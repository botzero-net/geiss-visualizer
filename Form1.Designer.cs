namespace GeissVisualizer;

partial class Form1
{
    private System.ComponentModel.IContainer components = null;

    protected override void Dispose(bool disposing)
    {
        if (disposing && (components != null))
        {
            components.Dispose();
        }
        base.Dispose(disposing);
    }

    private void InitializeComponent()
    {
        this.components = new System.ComponentModel.Container();
        this.AutoScaleMode = System.Windows.Forms.AutoScaleMode.Font;
        this.ClientSize = new System.Drawing.Size(1024, 768);
        
        // Menu
        var menuStrip = new System.Windows.Forms.MenuStrip();
        var fileMenu = new System.Windows.Forms.ToolStripMenuItem("File");
        var openItem = new System.Windows.Forms.ToolStripMenuItem("Open...");
        openItem.Click += new System.EventHandler(this.OpenFile);
        openItem.ShortcutKeys = System.Windows.Forms.Keys.Control | System.Windows.Forms.Keys.O;
        fileMenu.DropDownItems.Add(openItem);
        menuStrip.Items.Add(fileMenu);
        this.MainMenuStrip = menuStrip;
        this.Controls.Add(menuStrip);
    }
}