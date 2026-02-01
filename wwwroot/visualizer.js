/**
 * Geiss Web Audio Visualizer
 * Real-time audio visualization using Web Audio API and WebGL
 */

class GeissVisualizer {
    constructor() {
        this.canvas = document.getElementById('glCanvas');
        this.gl = this.canvas.getContext('webgl2') || this.canvas.getContext('webgl');
        
        if (!this.gl) {
            alert('WebGL not supported by your browser');
            return;
        }
        
        // Audio context and nodes
        this.audioContext = null;
        this.analyser = null;
        this.source = null;
        this.gainNode = null;
        this.audioBuffer = null;
        this.isPlaying = false;
        this.isMicrophone = false;
        
        // Frequency data (64 bands)
        this.numBands = 64;
        this.frequencyData = new Uint8Array(this.numBands);
        this.smoothedBands = new Float32Array(this.numBands);
        
        // Beat detection
        this.beatHistory = [];
        this.beatThreshold = 0.6;
        this.beatDecay = 0.95;
        this.currentBeat = 0;
        this.bpm = 120;
        this.lastBeatTime = 0;
        
        // Visualization mode
        this.modes = ['plasma', 'tunnel', 'particles'];
        this.currentMode = 0;
        
        // Auto-cycle
        this.autoCycle = false;
        this.lastCycleTime = 0;
        this.cycleInterval = 15000; // 15 seconds
        
        // Time tracking
        this.startTime = Date.now();
        this.shaderTime = 0;
        
        // Mouse position for interactivity
        this.mouse = { x: 0.5, y: 0.5 };
        
        this.init();
    }
    
    init() {
        this.initWebGL();
        this.initUI();
        this.initEventListeners();
        this.resize();
        this.render();
    }
    
    initWebGL() {
        const gl = this.gl;
        
        // Compile shaders
        const vertexSource = document.getElementById('vertexShader').text;
        const fragmentSource = document.getElementById('fragmentShader').text;
        
        this.vertexShader = this.createShader(gl.VERTEX_SHADER, vertexSource);
        this.fragmentShader = this.createShader(gl.FRAGMENT_SHADER, fragmentSource);
        
        this.program = gl.createProgram();
        gl.attachShader(this.program, this.vertexShader);
        gl.attachShader(this.program, this.fragmentShader);
        gl.linkProgram(this.program);
        
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            console.error('Program link error:', gl.getProgramInfoLog(this.program));
        }
        
        // Create fullscreen quad
        const positions = new Float32Array([
            -1, -1,  1, -1,  -1,  1,
            -1,  1,  1, -1,   1,  1
        ]);
        
        this.positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
        
        // Get attribute and uniform locations
        this.positionLocation = gl.getAttribLocation(this.program, 'position');
        this.resolutionLocation = gl.getUniformLocation(this.program, 'resolution');
        this.timeLocation = gl.getUniformLocation(this.program, 'time');
        this.volumeLocation = gl.getUniformLocation(this.program, 'volume');
        this.beatLocation = gl.getUniformLocation(this.program, 'beat');
        this.bpmLocation = gl.getUniformLocation(this.program, 'bpm');
        this.bandsLocation = gl.getUniformLocation(this.program, 'bands');
        this.modeLocation = gl.getUniformLocation(this.program, 'mode');
        this.mouseLocation = gl.getUniformLocation(this.program, 'mouse');
    }
    
    createShader(type, source) {
        const gl = this.gl;
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error('Shader compile error:', gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        return shader;
    }
    
    initUI() {
        // UI elements
        this.fileInput = document.getElementById('audioFile');
        this.btnMic = document.getElementById('btn-mic');
        this.btnPlay = document.getElementById('btn-play');
        this.btnPause = document.getElementById('btn-pause');
        this.volumeSlider = document.getElementById('volume');
        this.volumeLabel = document.getElementById('volume-label');
        this.autoCycleCheckbox = document.getElementById('auto-cycle');
        this.statusDiv = document.getElementById('status');
        this.playbackControls = document.getElementById('playback-controls');
        this.audioInfo = document.getElementById('audio-info');
        
        // Mode buttons
        this.modeButtons = document.querySelectorAll('.mode-btn');
        this.modeButtons.forEach((btn, index) => {
            btn.addEventListener('click', () => this.setMode(index));
        });
        
        // Volume bars
        this.volumeBar = document.getElementById('volume-bar');
        this.bassBar = document.getElementById('bass-bar');
        this.midsBar = document.getElementById('mids-bar');
        this.highsBar = document.getElementById('highs-bar');
        this.beatIndicator = document.getElementById('beat-indicator');
    }
    
    initEventListeners() {
        // File upload
        this.fileInput.addEventListener('change', (e) => this.handleFileUpload(e));
        
        // Microphone
        this.btnMic.addEventListener('click', () => this.initMicrophone());
        
        // Playback controls
        this.btnPlay.addEventListener('click', () => this.play());
        this.btnPause.addEventListener('click', () => this.pause());
        
        // Volume
        this.volumeSlider.addEventListener('input', (e) => {
            const vol = e.target.value / 100;
            this.volumeLabel.textContent = e.target.value + '%';
            if (this.gainNode) {
                this.gainNode.gain.value = vol;
            }
        });
        
        // Auto-cycle
        this.autoCycleCheckbox.addEventListener('change', (e) => {
            this.autoCycle = e.target.checked;
            if (this.autoCycle) {
                this.lastCycleTime = Date.now();
            }
        });
        
        // Window resize
        window.addEventListener('resize', () => this.resize());
        
        // Mouse tracking
        window.addEventListener('mousemove', (e) => {
            this.mouse.x = e.clientX / window.innerWidth;
            this.mouse.y = 1.0 - (e.clientY / window.innerHeight);
        });
    }
    
    async initAudioContext() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // Create analyser
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256; // 128 frequency bins
            this.analyser.smoothingTimeConstant = 0.8;
            
            // Create gain node
            this.gainNode = this.audioContext.createGain();
            this.gainNode.gain.value = 0.7;
            
            // Connect: source -> gain -> analyser -> destination
            this.gainNode.connect(this.analyser);
            this.analyser.connect(this.audioContext.destination);
        }
        
        if (this.audioContext.state === 'suspended') {
            await this.audioContext.resume();
        }
    }
    
    async handleFileUpload(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        try {
            this.statusDiv.textContent = 'Loading audio...';
            
            await this.initAudioContext();
            
            // Stop any existing playback
            this.stop();
            
            // Read file
            const arrayBuffer = await file.arrayBuffer();
            this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
            
            this.statusDiv.textContent = `Loaded: ${file.name}`;
            this.playbackControls.style.display = 'flex';
            this.audioInfo.style.display = 'block';
            
            // Auto-start playback
            this.play();
            
        } catch (error) {
            console.error('Error loading audio:', error);
            this.statusDiv.textContent = 'Error loading audio file';
        }
    }
    
    async initMicrophone() {
        try {
            this.statusDiv.textContent = 'Requesting microphone access...';
            
            await this.initAudioContext();
            
            // Stop any existing playback
            this.stop();
            
            // Get microphone stream
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            // Create source from stream
            this.source = this.audioContext.createMediaStreamSource(stream);
            this.source.connect(this.gainNode);
            
            // Don't connect to destination (avoid feedback)
            this.analyser.disconnect();
            this.source.connect(this.analyser);
            
            this.isMicrophone = true;
            this.statusDiv.textContent = '🎤 Microphone active';
            this.audioInfo.style.display = 'block';
            this.playbackControls.style.display = 'none';
            
        } catch (error) {
            console.error('Microphone error:', error);
            this.statusDiv.textContent = 'Microphone access denied';
        }
    }
    
    play() {
        if (!this.audioBuffer || this.isPlaying) return;
        
        // Create buffer source
        this.source = this.audioContext.createBufferSource();
        this.source.buffer = this.audioBuffer;
        this.source.loop = true;
        
        // Connect: source -> gain -> analyser -> destination
        this.source.connect(this.gainNode);
        
        this.source.start(0);
        this.isPlaying = true;
        this.statusDiv.textContent = '▶ Playing';
    }
    
    pause() {
        if (this.source && !this.isMicrophone) {
            this.source.stop();
            this.source = null;
            this.isPlaying = false;
            this.statusDiv.textContent = '⏸ Paused';
        }
    }
    
    stop() {
        if (this.source) {
            try {
                this.source.stop();
            } catch (e) {}
            this.source = null;
        }
        this.isPlaying = false;
        this.isMicrophone = false;
    }
    
    setMode(index) {
        this.currentMode = index;
        
        // Update UI
        this.modeButtons.forEach((btn, i) => {
            btn.classList.toggle('active', i === index);
        });
    }
    
    cycleMode() {
        const nextMode = (this.currentMode + 1) % this.modes.length;
        this.setMode(nextMode);
    }
    
    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
    
    analyzeAudio() {
        if (!this.analyser) {
            // Return silence if no audio
            this.smoothedBands.fill(0);
            this.currentBeat = this.currentBeat * this.beatDecay;
            return;
        }
        
        // Get frequency data
        const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteFrequencyData(dataArray);
        
        // Map to 64 bands
        const binCount = this.analyser.frequencyBinCount;
        const binsPerBand = Math.floor(binCount / this.numBands);
        
        let totalVolume = 0;
        
        for (let i = 0; i < this.numBands; i++) {
            let sum = 0;
            const startBin = i * binsPerBand;
            const endBin = Math.min(startBin + binsPerBand, binCount);
            
            for (let j = startBin; j < endBin; j++) {
                sum += dataArray[j];
            }
            
            const average = sum / (endBin - startBin) / 255.0; // Normalize to 0-1
            
            // Smooth the values
            this.smoothedBands[i] = this.smoothedBands[i] * 0.7 + average * 0.3;
            totalVolume += average;
        }
        
        this.volume = totalVolume / this.numBands;
        
        // Beat detection using bass frequencies (first 4 bands)
        const bassEnergy = this.smoothedBands.slice(0, 4).reduce((a, b) => a + b, 0) / 4;
        
        // Update beat history
        this.beatHistory.push(bassEnergy);
        if (this.beatHistory.length > 43) { // ~1 second at 60fps
            this.beatHistory.shift();
        }
        
        // Calculate average energy
        const avgEnergy = this.beatHistory.reduce((a, b) => a + b, 0) / this.beatHistory.length;
        
        // Detect beat
        if (bassEnergy > avgEnergy * 1.3 && bassEnergy > this.beatThreshold) {
            const now = Date.now();
            if (now - this.lastBeatTime > 250) { // Minimum 250ms between beats
                this.currentBeat = 1.0;
                this.lastBeatTime = now;
                
                // Estimate BPM
                if (this.beatHistory.length > 10) {
                    this.bpm = Math.round(60000 / (now - this.lastBeatTime));
                }
            }
        }
        
        // Decay beat
        this.currentBeat *= this.beatDecay;
        
        // Update UI bars
        this.updateUIBars(bassEnergy);
    }
    
    updateUIBars(bassEnergy) {
        // Volume bar
        this.volumeBar.style.width = (this.volume * 100) + '%';
        
        // Bass bar
        this.bassBar.style.width = (bassEnergy * 100) + '%';
        
        // Mids (average of bands 16-32)
        let mids = 0;
        for (let i = 16; i < 32; i++) mids += this.smoothedBands[i];
        mids /= 16;
        this.midsBar.style.width = (mids * 100) + '%';
        
        // Highs (average of bands 48-64)
        let highs = 0;
        for (let i = 48; i < 64; i++) highs += this.smoothedBands[i];
        highs /= 16;
        this.highsBar.style.width = (highs * 100) + '%';
        
        // Beat indicator
        if (this.currentBeat > 0.5) {
            this.beatIndicator.classList.add('active');
        } else {
            this.beatIndicator.classList.remove('active');
        }
    }
    
    checkAutoCycle() {
        if (!this.autoCycle) return;
        
        const now = Date.now();
        if (now - this.lastCycleTime > this.cycleInterval) {
            this.cycleMode();
            this.lastCycleTime = now;
        }
    }
    
    render() {
        const gl = this.gl;
        
        // Analyze audio
        this.analyzeAudio();
        
        // Check auto-cycle
        this.checkAutoCycle();
        
        // Update shader time
        this.shaderTime = (Date.now() - this.startTime) / 1000;
        
        // Clear
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        
        // Use program
        gl.useProgram(this.program);
        
        // Set attributes
        gl.enableVertexAttribArray(this.positionLocation);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
        gl.vertexAttribPointer(this.positionLocation, 2, gl.FLOAT, false, 0, 0);
        
        // Set uniforms
        gl.uniform2f(this.resolutionLocation, this.canvas.width, this.canvas.height);
        gl.uniform1f(this.timeLocation, this.shaderTime);
        gl.uniform1f(this.volumeLocation, this.volume || 0);
        gl.uniform1f(this.beatLocation, this.currentBeat);
        gl.uniform1f(this.bpmLocation, this.bpm);
        gl.uniform1fv(this.bandsLocation, this.smoothedBands);
        gl.uniform1i(this.modeLocation, this.currentMode);
        gl.uniform2f(this.mouseLocation, this.mouse.x, this.mouse.y);
        
        // Draw
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        
        // Next frame
        requestAnimationFrame(() => this.render());
    }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    new GeissVisualizer();
});
