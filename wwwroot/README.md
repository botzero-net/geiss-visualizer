# 🎵 Geiss Web Audio Visualizer

A real-time audio visualization app inspired by Ryan Geiss's legendary Milkdrop visualizer for Winamp. Built with Web Audio API and WebGL shaders.

![Geiss Visualizer](screenshot.png)

## ✨ Features

- **File Upload** - Load any WAV, MP3, OGG, FLAC, or M4A file
- **Microphone Input** - Visualize live audio from your microphone
- **3 Visualization Modes:**
  - 🌌 **Plasma** - Flowing, reactive color patterns with audio-reactive distortions
  - 🌀 **Tunnel** - Rotating portal effect with frequency-reactive rings
  - ✨ **Particles** - Beat-triggered particle bursts with constellation effects
- **Auto-Cycle** - Automatically switch visualizations every 15 seconds
- **Real-time Analysis** - 64-band FFT frequency analysis
- **Beat Detection** - Dynamic beat detection for reactive effects
- **Responsive UI** - Clean, dark interface with neon accents

## 🚀 Quick Start

### Option 1: Open Directly
Simply open `index.html` in a modern web browser:
```bash
# Using Python's built-in server (recommended)
python3 -m http.server 8000

# Then open http://localhost:8000
```

### Option 2: Using Node.js
```bash
# Install a simple static server
npm install -g serve

# Serve the wwwroot directory
serve wwwroot
```

### Option 3: Using VS Code
Install the "Live Server" extension and right-click on `index.html` → "Open with Live Server"

## 🎮 Usage

1. **Upload Audio** - Click "Choose File" and select an audio file, or click "Use Microphone" for live input
2. **Select Visualization** - Click one of the three mode buttons (Plasma, Tunnel, Particles)
3. **Enable Auto-Cycle** - Check the box to automatically switch modes every 15 seconds
4. **Adjust Volume** - Use the volume slider to control playback level

## 🎨 Visualization Modes

### Plasma Mode
Classic Geiss-style plasma with:
- Multi-layered noise functions
- Audio-reactive color shifts
- Bass/mid/high frequency separation
- Beat-pulsing intensity

### Tunnel Mode
Immersive rotating tunnel featuring:
- Spiral patterns that react to bass
- Frequency-reactive concentric rings
- 64-band frequency visualization
- Portal glow effects

### Particles Mode
Dynamic particle system with:
- Beat-triggered particle bursts
- Colorful particle clouds
- Constellation line effects on beats
- Center burst flash on strong beats

## 🔧 Technical Details

- **Web Audio API** - Native browser audio processing (no external libraries)
- **WebGL Shaders** - Custom GLSL fragment shaders for all effects
- **64-band FFT** - Real-time frequency analysis
- **Beat Detection** - Dynamic threshold algorithm
- **Responsive Design** - Works on desktop and mobile

## 🌐 Browser Support

- Chrome/Edge 80+
- Firefox 75+
- Safari 14+
- Opera 67+

Requires WebGL and Web Audio API support.

## 📁 File Structure

```
wwwroot/
├── index.html      # Main HTML with embedded shaders
├── visualizer.js   # Audio engine and WebGL renderer
├── styles.css      # Dark theme with neon accents
└── README.md       # This file
```

## 🎛️ Controls

| Control | Description |
|---------|-------------|
| 📁 Audio File | Upload WAV, MP3, OGG, FLAC, M4A |
| 🎤 Microphone | Use live microphone input |
| ▶ Play / ⏸ Pause | Control audio playback |
| Volume Slider | Adjust playback volume |
| Plasma / Tunnel / Particles | Switch visualization mode |
| Auto-cycle | Toggle automatic mode switching |

## 🔊 Audio Visualization Bars

- **Volume** - Overall audio level (cyan)
- **Bass** - Low frequencies 20-250Hz (magenta)
- **Mids** - Mid frequencies 250Hz-4kHz (yellow)
- **Highs** - High frequencies 4kHz+ (green)
- **Beat** - Beat detection indicator (red pulse)

## 📝 License

MIT License - Feel free to use, modify, and distribute!

## 🙏 Credits

Inspired by Ryan Geiss's Milkdrop visualizer for Winamp.

Built with ❤️ using vanilla JavaScript and WebGL.

---

**Enjoy the visuals! 🎶✨**
