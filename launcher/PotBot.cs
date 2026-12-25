// Small launcher: PotBot.html is embedded in this program. On start, it is written
// to the user's local application data and opened in its own Microsoft Edge window.
// If Edge is not found, the default browser is used.

using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("PotBot")]
[assembly: AssemblyVersion("1.0.0.0")]

static class PotBotLauncher
{
    const string EdgeKey = @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe";

    [STAThread]
    static void Main()
    {
        try
        {
            string page = ExtractPage();
            string edge = FindEdge();
            if (edge != null)
            {
                string address = new Uri(page).AbsoluteUri;
                Process.Start(edge, "--app=\"" + address + "\" --window-size=1120,800");
            }
            else
            {
                Process.Start(page);
            }
        }
        catch (Exception error)
        {
            MessageBox.Show("PotBot konnte nicht gestartet werden.\n\n" + error.Message, "PotBot",
                MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    static string ExtractPage()
    {
        string folder = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PotBot");
        Directory.CreateDirectory(folder);
        string page = Path.Combine(folder, "PotBot.html");
        using (Stream source = Assembly.GetExecutingAssembly().GetManifestResourceStream("PotBot.html"))
        using (FileStream target = File.Create(page))
        {
            source.CopyTo(target);
        }
        return page;
    }

    static string FindEdge()
    {
        foreach (RegistryKey root in new[] { Registry.CurrentUser, Registry.LocalMachine })
        {
            using (RegistryKey key = root.OpenSubKey(EdgeKey))
            {
                string path = key == null ? null : key.GetValue("") as string;
                if (path != null && File.Exists(path)) return path;
            }
        }
        return null;
    }
}
