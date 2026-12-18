# Moodle Submission Instructions

Submit under the **SSED ESE Set-A** assignment using these exact details.

## Online text / URL fields

- Student name: Ankit Kumar Gupta
- University roll number: 202401100300048
- Branch: CSE (AI)
- Section: A
- Set: A
- Date: 18 December 2026
- Fork URL: https://github.com/ankitgupta56/SSED-ESE-Set-A
- Mandatory Pull Request URL: https://github.com/atindeRR/SSED-ESE-Set-A/pull/126
- Backend image: https://hub.docker.com/r/ankit5661/bookstore-backend/tags
- Frontend image: https://hub.docker.com/r/ankit5661/bookstore-frontend/tags
- Local application URL for evaluator reproduction: http://localhost:18080 after running `kubectl port-forward -n bookstore service/frontend 18080:80`

## Files to upload

1. `SSED-ESE-Set-A-202401100300048.zip`
2. `SSED-ESE-Set-A-202401100300048-Report.pdf`

If Moodle accepts only one file, upload the ZIP; it already contains the PDF report and all required deliverables.

## Final Moodle steps

1. Open the Set-A assignment and select **Add submission**.
2. Paste the fork and Pull Request URLs into the online text or URL fields.
3. Upload the ZIP and PDF listed above without renaming them.
4. Save changes and reopen the draft submission to confirm both links are clickable and both files download correctly.
5. Select **Submit assignment**, accept the originality/declaration checkbox if displayed, and confirm submission.
6. Save a screenshot of Moodle's final submitted status, timestamp and file list for personal records.

Do not upload `.env`, Docker credentials, Kubernetes runtime Secret values, the local `tools` directory, dependency caches, or the `.git` directory.
