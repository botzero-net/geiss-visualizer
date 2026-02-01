using System;
using System.Windows.Forms;

namespace GeissVisualizer;

static class Program
{
    [STAThread]
    static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new Form1());
    }
}