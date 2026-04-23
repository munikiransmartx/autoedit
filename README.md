# AutoEdit — AI Video Editor

AI-driven video editing engine with manual timeline editing and AI-powered clip selection.

## Features

- **Drag-and-drop** video upload (MP4, MOV, WebM)
- **Timeline editor** — visual clip management with cut, delete, and auto-merge
- **Keyboard shortcuts** — Space (play/pause), C (cut), Arrow keys (seek)
- **AI Edit mode** — transcribe audio with Whisper, then use natural language to select clips
- **Export** — merge selected clips into a single video via FFmpeg

## Prerequisites

- **Node.js** 18+
- **Python** 3.8+ with pip
- **FFmpeg** installed and available in PATH

## Setup

```bash
# Install Node dependencies
npm install

# Install Python dependencies (Whisper)
pip install -r requirements.txt

# Copy environment file and add your Gemini API key
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY
```

### Get a Gemini API Key

1. Go to https://aistudio.google.com/apikey
2. Create an API key
3. Paste it into your `.env` file

## Run

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

## Usage

1. **Upload** a video by dragging it onto the upload area
2. **Manual Edit**: Use the timeline to cut clips (press C), remove unwanted sections
3. **AI Edit**: Click "AI Edit" tab → Transcribe → Enter instruction (e.g., "Keep only parts about money")
4. **Export**: Click "Export Video" to render and download the final cut

## Tech Stack

- **Next.js 14** (React, TypeScript)
- **Tailwind CSS** for styling
- **FFmpeg** for video processing
- **OpenAI Whisper** (local) for transcription
- **Google Gemini** for AI-powered clip selection
