# OpalTrack — Lightweight Win32 Active Window Helper
# Uses zero external binaries; compiles tiny P/Invoke wrapper in memory once,
# then outputs foreground process name + window title as JSON lines every second.

$OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class OpalWin32 {
    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll", SetLastError = true)]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);

    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern int GetWindowTextLength(IntPtr hWnd);
}
"@ -ErrorAction SilentlyContinue

while ($true) {
    try {
        $hwnd = [OpalWin32]::GetForegroundWindow()
        if ($hwnd -ne [IntPtr]::Zero) {
            [uint32]$procId = 0
            [void][OpalWin32]::GetWindowThreadProcessId($hwnd, [ref]$procId)

            $len = [OpalWin32]::GetWindowTextLength($hwnd)
            $title = ""
            if ($len -gt 0) {
                $sb = New-Object System.Text.StringBuilder ($len + 1)
                [void][OpalWin32]::GetWindowText($hwnd, $sb, $sb.Capacity)
                $title = $sb.ToString()
            }

            $procName = ""
            if ($procId -gt 0) {
                $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
                if ($proc) {
                    $procName = $proc.ProcessName
                }
            }

            if ($procName) {
                $payload = @{
                    processName = $procName
                    windowTitle = $title
                    pid = $procId
                } | ConvertTo-Json -Compress
                [Console]::Out.WriteLine($payload)
                [Console]::Out.Flush()
            }
        }
    } catch {
        # Silently continue on transient window close races
    }
    Start-Sleep -Milliseconds 1000
}
