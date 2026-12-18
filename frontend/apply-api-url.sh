#!/usr/bin/env bash
# Makes the frontend call /api/... relatively instead of hardcoded localhost:3000,
# so Nginx can proxy to the backend Service inside the cluster.
sed -i "s#import.meta.env.VITE_API_URL || 'http://localhost:3000'#import.meta.env.VITE_API_URL ?? ''#g" src/main.jsx
grep -n "VITE_API_URL" src/main.jsx
