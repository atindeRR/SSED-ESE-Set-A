#!/usr/bin/env python3
"""Fast, isolated regression tests for alert-demo's evidence completion gate.

Runs the real main; all commands, HTTP, evidence writes and time are fake.
Never reads or modifies saved evidence and never contacts a cluster.
"""
import base64
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, patch

sys.dont_write_bytecode = True
SPEC = importlib.util.spec_from_file_location('alert_demo', Path(__file__).with_name('alert-demo.py'))
assert SPEC is not None and SPEC.loader is not None
DEMO = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(DEMO)


class AlertEvidenceTests(unittest.TestCase):
    def exercise(self, controlled=('pending', 'firing'), final=('inactive',), failure=None):
        writes = []
        commands = []
        enabled = False
        restored = False
        evaluations = 0
        clock = 0

        def monotonic():
            nonlocal clock
            clock += 20
            return clock

        def command(*args):
            nonlocal enabled, restored
            commands.append(args)
            if args[:2] == ('get', 'secret'):
                return json.dumps({'data': {'admin-password': base64.b64encode(b'fake').decode()}})
            if args[:2] == ('patch', 'configmap'):
                enabled = json.loads(args[-1])['data']['ENABLE_TEST_ERRORS'] == 'true'
                restored = not enabled
                if enabled and failure == 'command':
                    raise RuntimeError('mock command failure')
            return ''

        def urlopen(request, timeout):
            nonlocal evaluations
            if '/api/v1/rules' in request.full_url:
                if restored and failure == 'observation':
                    raise RuntimeError('mock observation failure')
                if enabled:
                    states = [controlled[evaluations % len(controlled)]] if controlled else []
                    evaluations += 1
                else:
                    states = final if restored else ('inactive',)
                return io.StringIO(json.dumps({'data': {'groups': [{'rules': [{'state': s} for s in states]}]}}))
            if enabled and failure == 'traffic':
                raise RuntimeError('mock traffic failure')
            response = Mock(wraps=io.StringIO('mock HTTP response'))
            response.status = 500 if enabled else 200
            response.__enter__ = Mock(return_value=response)
            response.__exit__ = Mock(return_value=False)
            return response

        output = Mock()
        output.write_text.side_effect = lambda text: writes.append(json.loads(text))
        fake_time = Mock()
        fake_time.monotonic.side_effect = monotonic
        fake_time.strftime.return_value = 'mock-time'
        error = None
        with patch.object(DEMO, 'OUT', output), patch.object(DEMO, 'command', side_effect=command), \
                patch.object(DEMO, 'urlopen', side_effect=urlopen), patch.object(DEMO, 'time', fake_time), \
                contextlib.redirect_stdout(io.StringIO()):
            try:
                DEMO.main()
            except (AssertionError, RuntimeError) as exc:
                error = exc
        return writes, commands, error

    def assert_incomplete(self, writes):
        self.assertTrue(writes, 'An incomplete artifact must remain available')
        for index, artifact in enumerate(writes):
            with self.subTest(write=index):
                self.assertIs(artifact.get('complete'), False)
                self.assertIs(artifact.get('verification_passed'), False)

    def test_failed_transition_never_marks_any_write_complete(self):
        for controlled, final in [
            (('firing',), ('inactive',)),
            (('pending',), ('inactive',)),
            (('pending', 'firing'), ('firing',)),
            (('pending', 'firing'), ()),
        ]:
            with self.subTest(controlled=controlled, final=final):
                writes, _, error = self.exercise(controlled, final)
                self.assertIsInstance(error, AssertionError)
                self.assert_incomplete(writes)

    def test_runtime_failure_preserves_incomplete_artifact_and_cleanup(self):
        for failure in ('traffic', 'command', 'observation'):
            with self.subTest(failure=failure):
                writes, commands, error = self.exercise(failure=failure)
                self.assertIsInstance(error, RuntimeError)
                self.assert_incomplete(writes)
                patches = [json.loads(c[-1])['data']['ENABLE_TEST_ERRORS'] for c in commands if c[0] == 'patch']
                self.assertEqual(patches, ['true', 'false'])
                self.assertIn(('rollout', 'restart', 'deployment/backend'), commands)
                self.assertIn(('rollout', 'status', 'deployment/backend', '--timeout=180s'), commands)

    def test_success_marks_only_verified_final_write_complete(self):
        writes, commands, error = self.exercise()
        self.assertIsNone(error)
        self.assert_incomplete(writes[:-1])
        self.assertIs(writes[-1].get('complete'), True)
        self.assertIs(writes[-1].get('verification_passed'), True)
        self.assertEqual(writes[-1]['observed_states'], ['firing', 'inactive', 'pending'])
        self.assertEqual(set(writes[-1]['traffic']), {'normal', 'controlled_500', 'recovery'})
        self.assertEqual(sum(c[:2] == ('rollout', 'restart') for c in commands), 2)
        self.assertEqual(sum(c[:2] == ('rollout', 'status') for c in commands), 2)


if __name__ == '__main__':
    unittest.main(verbosity=2)
