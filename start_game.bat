@echo off
echo Starting MOTO RUSH 3D server on http://localhost:8080 ...
start "" http://localhost:8080
python -m http.server 8080
pause
