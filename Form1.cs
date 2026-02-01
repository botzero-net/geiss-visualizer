using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using NAudio.Wave;
using NAudio.Dsp;
using System;
using System.IO;
using System.Linq;
using System.Windows.Forms;

namespace GeissVisualizer;

public partial class Form1 : Form
{
    private WebView2 webView;
    private IWavePlayer? wavePlayer;
    private AudioFileReader? audioFile;
    private SampleAggregator? sampleAggregator;
    
    private const int FftLength = 2048;
    private const int Bands = 64;
    private double[] frequencyBands = new double[Bands];
    private double[] bandHistory = new double[Bands];
    private double[] bandVelocity = new double[Bands];
    private double overallVolume = 0;
    private double beatIntensity = 0;
    private double bpm = 120;
    private DateTime lastBeatTime = DateTime.MinValue;
    private int beatCount = 0;
    
    public Form1()
    {
        InitializeComponent();
        InitializeWebView();
        this.Text = "Geiss Visualizer";
        this.Size = new System.Drawing.Size(1024, 768);
    }

    private async void InitializeWebView()
    {
        webView = new WebView2();
        webView.Dock = DockStyle.Fill;
        this.Controls.Add(webView);
        
        await webView.EnsureCoreWebView2Async();
        
        string wwwrootPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "wwwroot");
        webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
            "geiss.app", wwwrootPath, CoreWebView2HostResourceAccessKind.Allow);
        
        webView.Source = new Uri("http://geiss.app/index.html");
    }

    private void OpenFile(object sender, EventArgs e)
    {
        using var dialog = new OpenFileDialog();
        dialog.Filter = "Audio Files|*.mp3;*.wav;*.flac;*.ogg;*.m4a|All Files|*.*";
        
        if (dialog.ShowDialog() == DialogResult.OK)
        {
            LoadAndPlay(dialog.FileName);
        }
    }

    private void LoadAndPlay(string filePath)
    {
        StopPlayback();
        
        try
        {
            audioFile = new AudioFileReader(filePath);
            sampleAggregator = new SampleAggregator(FftLength);
            sampleAggregator.FftCalculated += OnFftCalculated;
            sampleAggregator.PerformFFT = true;
            
            var notificationStream = new NotificationStream(audioFile, sampleAggregator);
            wavePlayer = new WasapiOut();
            wavePlayer.Init(notificationStream);
            wavePlayer.Play();
            
            this.Text = $"Geiss Visualizer - {Path.GetFileName(filePath)}";
        }
        catch (Exception ex)
        {
            MessageBox.Show($"Error loading file: {ex.Message}");
        }
    }

    private void StopPlayback()
    {
        wavePlayer?.Stop();
        wavePlayer?.Dispose();
        wavePlayer = null;
        audioFile?.Dispose();
        audioFile = null;
    }

    private void OnFftCalculated(object sender, FftEventArgs e)
    {
        ProcessFFT(e.Result);
        SendDataToWebView();
    }

    private void ProcessFFT(Complex[] fftResult)
    {
        // Calculate frequency bands (logarithmic scale like Geiss)
        int samplesPerBand = fftResult.Length / 2 / Bands;
        
        for (int i = 0; i < Bands; i++)
        {
            double sum = 0;
            int startBin = (int)(i * samplesPerBand * Math.Pow(2, i / 10.0));
            int endBin = (int)((i + 1) * samplesPerBand * Math.Pow(2, (i + 1) / 10.0));
            startBin = Math.Min(startBin, fftResult.Length / 2 - 1);
            endBin = Math.Min(endBin, fftResult.Length / 2);
            
            for (int j = startBin; j < endBin && j < fftResult.Length / 2; j++)
            {
                double magnitude = Math.Sqrt(fftResult[j].X * fftResult[j].X + fftResult[j].Y * fftResult[j].Y);
                sum += magnitude;
            }
            
            double avg = sum / Math.Max(1, endBin - startBin);
            frequencyBands[i] = Math.Log10(avg + 1) * 0.5;
        }

        // Calculate overall volume
        overallVolume = frequencyBands.Average();
        
        // Beat detection using bass band (0-150Hz approx)
        double bassEnergy = frequencyBands.Take(4).Average();
        double bassVelocity = bassEnergy - bandHistory.Take(4).Average();
        
        // Beat threshold
        if (bassVelocity > 0.15 && bassEnergy > 0.3)
        {
            var now = DateTime.Now;
            if ((now - lastBeatTime).TotalMilliseconds > 200) // Debounce
            {
                beatIntensity = Math.Min(1.0, bassEnergy * 2);
                lastBeatTime = now;
                beatCount++;
                
                // Estimate BPM
                if (beatCount > 4)
                {
                    double avgBeatInterval = (now - lastBeatTime).TotalSeconds / beatCount;
                    bpm = 60.0 / Math.Max(avgBeatInterval, 0.4);
                }
            }
        }
        else
        {
            beatIntensity *= 0.9; // Decay
        }
        
        // Update history
        Array.Copy(frequencyBands, bandHistory, Bands);
    }

    private void SendDataToWebView()
    {
        if (webView?.CoreWebView2 == null) return;
        
        var data = new
        {
            bands = frequencyBands,
            volume = overallVolume,
            beat = beatIntensity,
            bpm = bpm,
            time = DateTime.Now.TimeOfDay.TotalSeconds
        };
        
        string json = System.Text.Json.JsonSerializer.Serialize(data);
        webView.CoreWebView2.ExecuteScriptAsync($"updateAudioData({json})");
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        StopPlayback();
        base.OnFormClosing(e);
    }
}

// Sample aggregator for FFT
public class SampleAggregator
{
    private readonly Complex[] fftBuffer;
    private readonly float[] samples;
    private int sampleCount;
    private readonly int fftLength;
    
    public bool PerformFFT { get; set; }
    public event EventHandler<FftEventArgs>? FftCalculated;
    
    public SampleAggregator(int fftLength)
    {
        this.fftLength = fftLength;
        fftBuffer = new Complex[fftLength];
        samples = new float[fftLength];
    }
    
    public void Add(float value)
    {
        samples[sampleCount] = value;
        sampleCount++;
        
        if (sampleCount >= fftLength)
        {
            if (PerformFFT)
            {
                CalculateFFT();
            }
            sampleCount = 0;
        }
    }
    
    private void CalculateFFT()
    {
        for (int i = 0; i < fftLength; i++)
        {
            fftBuffer[i].X = samples[i] * (float)FastFourierTransform.HammingWindow(i, fftLength);
            fftBuffer[i].Y = 0;
        }
        
        FastFourierTransform.FFT(true, (int)Math.Log2(fftLength), fftBuffer);
        FftCalculated?.Invoke(this, new FftEventArgs(fftBuffer));
    }
}

public class FftEventArgs : EventArgs
{
    public Complex[] Result { get; }
    public FftEventArgs(Complex[] result) => Result = result;
}

// Notification stream to capture audio samples
public class NotificationStream : WaveStream
{
    private readonly WaveStream source;
    private readonly SampleAggregator aggregator;
    
    public NotificationStream(WaveStream source, SampleAggregator aggregator)
    {
        this.source = source;
        this.aggregator = aggregator;
    }
    
    public override WaveFormat WaveFormat => source.WaveFormat;
    public override long Length => source.Length;
    public override long Position { get => source.Position; set => source.Position = value; }
    
    public override int Read(byte[] buffer, int offset, int count)
    {
        int bytesRead = source.Read(buffer, offset, count);
        
        // Convert to samples for analysis
        int samplesRead = bytesRead / 4; // 16-bit stereo = 4 bytes per sample frame
        for (int i = 0; i < samplesRead; i++)
        {
            float left = BitConverter.ToInt16(buffer, offset + i * 4) / 32768f;
            float right = BitConverter.ToInt16(buffer, offset + i * 4 + 2) / 32768f;
            aggregator.Add((left + right) * 0.5f); // Mono mix
        }
        
        return bytesRead;
    }
}