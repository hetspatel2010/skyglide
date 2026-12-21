using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Automation;

namespace SkyGlideNative
{
    internal static class Win32
    {
        public static readonly IntPtr DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = new IntPtr(-4);
        public const int SM_CXSCREEN = 0;
        public const int SM_CYSCREEN = 1;
        public const int SM_XVIRTUALSCREEN = 76;
        public const int SM_YVIRTUALSCREEN = 77;
        public const int SM_CXVIRTUALSCREEN = 78;
        public const int SM_CYVIRTUALSCREEN = 79;

        public const int WH_KEYBOARD_LL = 13;
        public const int WH_MOUSE_LL = 14;
        public const int WM_KEYDOWN = 0x0100;
        public const int WM_KEYUP = 0x0101;
        public const int WM_SYSKEYDOWN = 0x0104;
        public const int WM_SYSKEYUP = 0x0105;
        public const int WM_MOUSEMOVE = 0x0200;
        public const int VK_ESCAPE = 0x1B;
        public const uint LLMHF_INJECTED = 0x00000001;
        public const uint LLMHF_LOWER_IL_INJECTED = 0x00000002;
        public const uint LLKHF_INJECTED = 0x00000010;
        public const uint DESKTOP_READOBJECTS = 0x0001;
        public const int UOI_NAME = 2;
        public const int SW_RESTORE = 9;
        public const int SRCCOPY = 0x00CC0020;
        public const int CAPTUREBLT = 0x40000000;

        [StructLayout(LayoutKind.Sequential)]
        public struct POINT { public int x, y; }

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT { public int left, top, right, bottom; }

        [StructLayout(LayoutKind.Sequential)]
        public struct MSLLHOOKSTRUCT
        {
            public POINT pt;
            public uint mouseData;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct KBDLLHOOKSTRUCT
        {
            public uint vkCode;
            public uint scanCode;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct MSG
        {
            public IntPtr hwnd;
            public uint message;
            public IntPtr wParam;
            public IntPtr lParam;
            public uint time;
            public POINT pt;
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        public struct MONITORINFOEX
        {
            public int cbSize;
            public RECT rcMonitor;
            public RECT rcWork;
            public uint dwFlags;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
            public string szDevice;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct BITMAPINFOHEADER
        {
            public uint biSize;
            public int biWidth;
            public int biHeight;
            public ushort biPlanes;
            public ushort biBitCount;
            public uint biCompression;
            public uint biSizeImage;
            public int biXPelsPerMeter;
            public int biYPelsPerMeter;
            public uint biClrUsed;
            public uint biClrImportant;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct BITMAPINFO
        {
            public BITMAPINFOHEADER bmiHeader;
            public uint bmiColors;
        }

        public delegate IntPtr LowLevelHookProc(int nCode, IntPtr wParam, IntPtr lParam);
        public delegate bool MonitorEnumProc(IntPtr hMonitor, IntPtr hdcMonitor, ref RECT lprcMonitor, IntPtr dwData);
        public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")] public static extern IntPtr SetProcessDpiAwarenessContext(IntPtr value);
        [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr value);
        [DllImport("user32.dll")] public static extern int GetSystemMetrics(int nIndex);
        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
        [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
        [DllImport("user32.dll")] public static extern int GetWindowThreadProcessId(IntPtr hWnd, out int lpdwProcessId);
        [DllImport("user32.dll")] public static extern int GetWindowThreadProcessId(IntPtr hWnd, IntPtr lpdwProcessId);
        [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowTextW(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
        [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr hWnd, int flags);
        [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT point);
        [DllImport("user32.dll")] public static extern IntPtr GetDC(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);
        [DllImport("user32.dll")] public static extern bool EnumDisplayMonitors(IntPtr hdc, IntPtr lprcClip, MonitorEnumProc lpfnEnum, IntPtr dwData);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool GetMonitorInfoW(IntPtr hMonitor, ref MONITORINFOEX lpmi);
        [DllImport("shcore.dll")] public static extern int GetDpiForMonitor(IntPtr hmonitor, int dpiType, out uint dpiX, out uint dpiY);

        [DllImport("user32.dll", SetLastError = true)] public static extern IntPtr SetWindowsHookExW(int idHook, LowLevelHookProc lpfn, IntPtr hMod, uint dwThreadId);
        [DllImport("user32.dll", SetLastError = true)] public static extern bool UnhookWindowsHookEx(IntPtr hhk);
        [DllImport("user32.dll")] public static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);
        [DllImport("user32.dll")] public static extern int GetMessageW(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);
        [DllImport("user32.dll")] public static extern bool PostThreadMessageW(uint idThread, uint msg, IntPtr wParam, IntPtr lParam);
        [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr GetModuleHandleW(string lpModuleName);

        [DllImport("user32.dll")] public static extern IntPtr OpenInputDesktop(uint dwFlags, bool fInherit, uint dwDesiredAccess);
        [DllImport("user32.dll")] public static extern bool CloseDesktop(IntPtr hDesktop);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool GetUserObjectInformationW(IntPtr hObj, int nIndex, byte[] pvInfo, int nLength, out int lpnLengthNeeded);

        [DllImport("gdi32.dll")] public static extern IntPtr CreateCompatibleDC(IntPtr hdc);
        [DllImport("gdi32.dll")] public static extern IntPtr CreateCompatibleBitmap(IntPtr hdc, int nWidth, int nHeight);
        [DllImport("gdi32.dll")] public static extern IntPtr SelectObject(IntPtr hdc, IntPtr hgdiobj);
        [DllImport("gdi32.dll")] public static extern bool BitBlt(IntPtr hdcDest, int nXDest, int nYDest, int nWidth, int nHeight, IntPtr hdcSrc, int nXSrc, int nYSrc, int dwRop);
        [DllImport("gdi32.dll")] public static extern bool DeleteDC(IntPtr hdc);
        [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr hObject);
        [DllImport("gdi32.dll")] public static extern int GetDIBits(IntPtr hdc, IntPtr hbmp, uint uStartScan, uint cScanLines, byte[] lpvBits, ref BITMAPINFO lpbi, uint uUsage);
    }

    internal static class JsonOut
    {
        private static readonly object LockObj = new object();
        private static readonly JavaScriptSerializer Serializer = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };

        public static void Emit(object obj)
        {
            string line = Serializer.Serialize(obj);
            lock (LockObj)
            {
                Console.Out.WriteLine(line);
                Console.Out.Flush();
            }
        }

        public static Dictionary<string, object> Parse(string line)
        {
            return Serializer.Deserialize<Dictionary<string, object>>(line);
        }
    }

    public sealed class ControlInfo
    {
        public string id, role, name;
        public double x, y, width, height;

        public bool Same(ControlInfo other)
        {
            return other != null && id == other.id && role == other.role && name == other.name &&
                   x == other.x && y == other.y && width == other.width && height == other.height;
        }
    }

    public sealed class Place
    {
        public string id;
        public double x, y, width, height;

        public static Place From(Rect box)
        {
            return box.IsEmpty || box.Width < 1 || box.Height < 1 ? null :
                new Place { x = box.X, y = box.Y, width = box.Width, height = box.Height };
        }
    }

    public sealed class FocusInfo
    {
        public string window;
        public Place frame, field;
    }

    public sealed class UiaActiveWindow
    {
        public string window;
        public List<ControlInfo> controls = new List<ControlInfo>();
        private readonly IntPtr handle;
        private readonly int owner, self;
        private readonly AutomationElement root;
        private readonly CacheRequest cache = new CacheRequest();
        private readonly TreeWalker walker = TreeWalker.ControlViewWalker;
        private readonly Stopwatch timer = Stopwatch.StartNew();
        private int remaining = 512;
        private AutomationElement target;

        private static string Identity(AutomationElement element, string prefix)
        {
            int[] id = element.GetRuntimeId();
            if (id == null || id.Length == 0) throw new InvalidOperationException();
            using (var sha = SHA256.Create())
            {
                var bytes = Encoding.UTF8.GetBytes(prefix + ":" + string.Join(".", id));
                return BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", "").ToLowerInvariant();
            }
        }

        public UiaActiveWindow(int self)
        {
            this.self = self;
            if (Win32.SetThreadDpiAwarenessContext(Win32.DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2) == IntPtr.Zero)
                throw new InvalidOperationException();
            handle = Win32.GetForegroundWindow();
            Win32.GetWindowThreadProcessId(handle, out owner);
            if (self <= 0 || owner == self || owner <= 0 || !Active()) throw new InvalidOperationException();
            root = AutomationElement.FromHandle(handle);
            if (root.Current.ProcessId == self || root.Current.IsPassword || root.Current.IsOffscreen)
                throw new InvalidOperationException();
            using (var app = Process.GetProcessById(owner))
                window = Identity(root, owner + ":" + app.StartTime.Ticks + ":" + handle);
            cache.Add(AutomationElement.ControlTypeProperty);
            cache.Add(AutomationElement.ProcessIdProperty);
            cache.Add(AutomationElement.IsPasswordProperty);
            cache.Add(AutomationElement.IsOffscreenProperty);
            cache.Add(AutomationElement.IsEnabledProperty);
            cache.Add(AutomationElement.BoundingRectangleProperty);
        }

        public bool Active()
        {
            int pid;
            return handle != IntPtr.Zero && Win32.GetForegroundWindow() == handle &&
                   Win32.GetWindowThreadProcessId(handle, out pid) != 0 && pid == owner &&
                   Win32.IsWindowVisible(handle) && Win32.IsWindowEnabled(handle) && !Win32.IsIconic(handle);
        }

        public static FocusInfo Focus(int self)
        {
            var view = new UiaActiveWindow(self);
            var info = new FocusInfo
            {
                window = view.window,
                frame = Place.From(view.root.Current.BoundingRectangle)
            };
            try
            {
                var element = AutomationElement.FocusedElement;
                if (element != null && element.Current.ProcessId != self && element.Current.HasKeyboardFocus &&
                    !Automation.Compare(element, view.root))
                {
                    var field = Place.From(element.Current.BoundingRectangle);
                    if (field != null)
                    {
                        field.id = Identity(element, view.window);
                        info.field = field;
                    }
                }
            }
            catch (Exception)
            {
                info.field = null;
            }
            return view.Active() ? info : null;
        }

        private bool Allowed(AutomationElement element)
        {
            var info = element.Cached;
            var type = info.ControlType;
            return info.ProcessId > 0 && info.ProcessId != self && info.IsEnabled && !info.IsPassword && !info.IsOffscreen &&
                   type != ControlType.Edit && type != ControlType.ComboBox && type != ControlType.Spinner &&
                   type != ControlType.Window;
        }

        private static string Role(ControlType type)
        {
            if (type == ControlType.Button) return "button";
            if (type == ControlType.Hyperlink) return "link";
            if (type == ControlType.CheckBox) return "checkbox";
            if (type == ControlType.TabItem) return "tab";
            if (type == ControlType.RadioButton) return "radio";
            if (type == ControlType.MenuItem) return "menuitem";
            return null;
        }

        private AutomationElement Hit(int x, int y)
        {
            var hwnd = Win32.WindowFromPoint(new Win32.POINT { x = x, y = y });
            if (hwnd == IntPtr.Zero || Win32.GetAncestor(hwnd, 2 /* GA_ROOT */) != handle) return null;
            var element = AutomationElement.FromPoint(new System.Windows.Point(x, y));
            for (int i = 0; i < 4 && element != null; i++)
            {
                var type = element.Current.ControlType;
                if (type != ControlType.Text && type != ControlType.Image) return element;
                element = walker.GetParent(element);
            }
            return null;
        }

        private ControlInfo Read(AutomationElement element)
        {
            var info = element.Cached;
            string role = Role(info.ControlType);
            var box = info.BoundingRectangle;
            if (role == null || box.IsEmpty || box.Width < 1 || box.Height < 1) return null;
            int x = checked((int)Math.Floor(box.X + box.Width / 2));
            int y = checked((int)Math.Floor(box.Y + box.Height / 2));
            var hit = Hit(x, y);
            if (hit == null || !Automation.Compare(element, hit)) return null;
            if (role == "button" && (bool)element.GetCurrentPropertyValue(AutomationElement.IsTogglePatternAvailableProperty))
                role = "switch";
            string name = element.Current.Name;
            if (string.IsNullOrWhiteSpace(name) || name.Length > 96) return null;
            return new ControlInfo
            {
                id = Identity(element, info.ProcessId.ToString()),
                role = role,
                name = name,
                x = box.X,
                y = box.Y,
                width = box.Width,
                height = box.Height
            };
        }

        private bool Done()
        {
            return remaining <= 0 || timer.ElapsedMilliseconds >= 600 || controls.Count >= 96;
        }

        public void Walk() { Visit(root, 0); }

        private void Visit(AutomationElement parent, int depth)
        {
            if (depth >= 32 || Done()) return;
            var node = walker.GetFirstChild(parent, cache);
            while (node != null && !Done())
            {
                remaining--;
                if (Allowed(node))
                {
                    var row = Read(node);
                    if (row != null) controls.Add(row);
                    Visit(node, depth + 1);
                }
                if (Done()) return;
                node = walker.GetNextSibling(node, cache);
            }
        }

        public void Probe(int x, int y)
        {
            var hit = Hit(x, y);
            if (hit == null) return;
            var node = hit.GetUpdatedCache(cache);
            var ancestor = node;
            for (int depth = 0; depth < 32 && ancestor != null; depth++)
            {
                if (!Allowed(ancestor)) return;
                ancestor = walker.GetParent(ancestor, cache);
                if (ancestor != null && Automation.Compare(ancestor, root))
                {
                    var row = Read(node);
                    object pattern;
                    if (row != null && (row.role != "button" ||
                        node.TryGetCurrentPattern(InvokePattern.Pattern, out pattern)))
                    {
                        target = node;
                        controls.Add(row);
                    }
                    return;
                }
            }
        }

        public bool Press()
        {
            object pattern;
            if (target == null || controls.Count != 1 || controls[0].role != "button" ||
                !target.TryGetCurrentPattern(InvokePattern.Pattern, out pattern)) return false;
            var current = target.GetUpdatedCache(cache);
            if (!Allowed(current) || !controls[0].Same(Read(current)) ||
                !current.Current.IsEnabled || !Active()) return false;
            ((InvokePattern)pattern).Invoke();
            return true;
        }
    }

    internal sealed class DxgiCapturer : IDisposable
    {
        private static readonly Guid IID_IDXGIFactory1 = new Guid("770aae78-f26f-4dba-a829-253c83d1b387");
        private static readonly Guid IID_IDXGIOutput1 = new Guid("00cddea8-939b-4b83-a340-a685226666cc");
        private static readonly Guid IID_ID3D11Texture2D = new Guid("6f15aaf2-d208-4e89-9ab4-489535d34f9c");
        private const int D3D_DRIVER_TYPE_UNKNOWN = 0;
        private const uint D3D11_SDK_VERSION = 7;
        private const int DXGI_ERROR_ACCESS_LOST = unchecked((int)0x887A0026);
        private const int DXGI_ERROR_WAIT_TIMEOUT = unchecked((int)0x887A0027);
        private const int DXGI_ERROR_UNSUPPORTED = unchecked((int)0x887A0004);
        private const int E_ACCESSDENIED = unchecked((int)0x80070005);

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct DXGI_OUTPUT_DESC
        {
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
            public string DeviceName;
            public Win32.RECT DesktopCoordinates;
            public int AttachedToDesktop;
            public int Rotation;
            public IntPtr Monitor;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct DXGI_OUTDUPL_POINTER_POSITION
        {
            public Win32.POINT Position;
            public int Visible;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct DXGI_OUTDUPL_FRAME_INFO
        {
            public long LastPresentTime;
            public long LastMouseUpdateTime;
            public uint AccumulatedFrames;
            public int RectsCoalesced;
            public int ProtectedContentMaskedOut;
            public DXGI_OUTDUPL_POINTER_POSITION PointerPosition;
            public uint TotalMetadataBufferSize;
            public uint PointerShapeBufferSize;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct D3D11_TEXTURE2D_DESC
        {
            public uint Width;
            public uint Height;
            public uint MipLevels;
            public uint ArraySize;
            public uint Format;
            public uint SampleCount;
            public uint SampleQuality;
            public uint Usage;
            public uint BindFlags;
            public uint CPUAccessFlags;
            public uint MiscFlags;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct D3D11_MAPPED_SUBRESOURCE
        {
            public IntPtr pData;
            public uint RowPitch;
            public uint DepthPitch;
        }

        [DllImport("dxgi.dll")]
        private static extern int CreateDXGIFactory1(ref Guid riid, out IntPtr ppFactory);
        [DllImport("d3d11.dll")]
        private static extern int D3D11CreateDevice(
            IntPtr pAdapter, int DriverType, IntPtr Software, uint Flags,
            int[] pFeatureLevels, uint FeatureLevels, uint SDKVersion,
            out IntPtr ppDevice, out int pFeatureLevel, out IntPtr ppImmediateContext);

        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate int QueryInterfaceFn(IntPtr self, ref Guid riid, out IntPtr ppv);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate uint ReleaseFn(IntPtr self);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate int EnumAdapters1Fn(IntPtr self, uint adapter, out IntPtr ppAdapter);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate int EnumOutputsFn(IntPtr self, uint output, out IntPtr ppOutput);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate int OutputGetDescFn(IntPtr self, out DXGI_OUTPUT_DESC pDesc);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate int DuplicateOutputFn(IntPtr self, IntPtr pDevice, out IntPtr ppOutputDuplication);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate int AcquireNextFrameFn(IntPtr self, uint timeoutInMs, out DXGI_OUTDUPL_FRAME_INFO pFrameInfo, out IntPtr ppDesktopResource);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate int ReleaseFrameFn(IntPtr self);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate int CreateTexture2DFn(IntPtr self, ref D3D11_TEXTURE2D_DESC pDesc, IntPtr pInitialData, out IntPtr ppTexture2D);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate void CopyResourceFn(IntPtr self, IntPtr pDstResource, IntPtr pSrcResource);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate int MapFn(IntPtr self, IntPtr pResource, uint subresource, uint mapType, uint mapFlags, out D3D11_MAPPED_SUBRESOURCE pMappedResource);
        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        private delegate void UnmapFn(IntPtr self, IntPtr pResource, uint subresource);

        private IntPtr _device = IntPtr.Zero;
        private IntPtr _context = IntPtr.Zero;
        private IntPtr _duplication = IntPtr.Zero;
        private IntPtr _staging = IntPtr.Zero;
        private int _width = 0, _height = 0, _originX = 0, _originY = 0;
        private byte[] _lastBgra = null;
        private bool _forceGdi = false;
        private DateTime _lastRebuildAttempt = DateTime.MinValue;
        private readonly object _captureLock = new object();
        private static readonly ImageCodecInfo CachedJpegCodec = GetJpegCodec();

        private static T Vtbl<T>(IntPtr ptr, int index)
        {
            IntPtr vtable = Marshal.ReadIntPtr(ptr);
            IntPtr fn = Marshal.ReadIntPtr(vtable, index * IntPtr.Size);
            return (T)(object)Marshal.GetDelegateForFunctionPointer(fn, typeof(T));
        }

        private static void SafeRelease(ref IntPtr ptr)
        {
            if (ptr != IntPtr.Zero)
            {
                try { Vtbl<ReleaseFn>(ptr, 2)(ptr); } catch { }
                ptr = IntPtr.Zero;
            }
        }

        public static bool IsSecureDesktop()
        {
            IntPtr desk = Win32.OpenInputDesktop(0, false, Win32.DESKTOP_READOBJECTS);
            if (desk == IntPtr.Zero) return true;
            try
            {
                byte[] buf = new byte[256];
                int needed;
                if (Win32.GetUserObjectInformationW(desk, Win32.UOI_NAME, buf, buf.Length, out needed))
                {
                    string name = Encoding.Unicode.GetString(buf, 0, Math.Max(0, needed - 2));
                    return !string.Equals(name, "Default", StringComparison.OrdinalIgnoreCase);
                }
                return false;
            }
            finally { Win32.CloseDesktop(desk); }
        }

        private bool InitDxgi()
        {
            DisposeDxgi();
            Guid factoryGuid = IID_IDXGIFactory1;
            IntPtr factory = IntPtr.Zero;
            int hr = CreateDXGIFactory1(ref factoryGuid, out factory);
            if (hr < 0 || factory == IntPtr.Zero) return false;
            try
            {
                var enumAdapters = Vtbl<EnumAdapters1Fn>(factory, 12);
                for (int pass = 0; pass < 2; pass++)
                {
                    uint adapterIndex = 0;
                    while (true)
                    {
                        IntPtr adapter;
                        if (enumAdapters(factory, adapterIndex++, out adapter) < 0) break;
                        try
                        {
                            var enumOutputs = Vtbl<EnumOutputsFn>(adapter, 7);
                            uint outIndex = 0;
                            while (true)
                            {
                                IntPtr output;
                                if (enumOutputs(adapter, outIndex++, out output) < 0) break;
                                try
                                {
                                    DXGI_OUTPUT_DESC desc;
                                    if (Vtbl<OutputGetDescFn>(output, 7)(output, out desc) < 0) continue;
                                    if (desc.AttachedToDesktop == 0) continue;
                                    bool isPrimary = (desc.DesktopCoordinates.left == 0 && desc.DesktopCoordinates.top == 0);
                                    if (pass == 0 && !isPrimary) continue;

                                    int[] levels = new int[] { 0xb100, 0xb000, 0xa100, 0xa000 };
                                    int fl;
                                    hr = D3D11CreateDevice(adapter, D3D_DRIVER_TYPE_UNKNOWN, IntPtr.Zero, 0, levels, (uint)levels.Length, D3D11_SDK_VERSION, out _device, out fl, out _context);
                                    if (hr < 0) continue;

                                    Guid out1Guid = IID_IDXGIOutput1;
                                    IntPtr output1;
                                    hr = Vtbl<QueryInterfaceFn>(output, 0)(output, ref out1Guid, out output1);
                                    if (hr < 0) { DisposeDxgi(); continue; }
                                    try
                                    {
                                        hr = Vtbl<DuplicateOutputFn>(output1, 22)(output1, _device, out _duplication);
                                        if (hr == E_ACCESSDENIED) { DisposeDxgi(); return false; }
                                        if (hr == DXGI_ERROR_UNSUPPORTED) { DisposeDxgi(); _forceGdi = true; return false; }
                                        if (hr < 0) { DisposeDxgi(); continue; }

                                        _originX = desc.DesktopCoordinates.left;
                                        _originY = desc.DesktopCoordinates.top;
                                        _width = desc.DesktopCoordinates.right - desc.DesktopCoordinates.left;
                                        _height = desc.DesktopCoordinates.bottom - desc.DesktopCoordinates.top;

                                        D3D11_TEXTURE2D_DESC tdesc = new D3D11_TEXTURE2D_DESC
                                        {
                                            Width = (uint)_width,
                                            Height = (uint)_height,
                                            MipLevels = 1,
                                            ArraySize = 1,
                                            Format = 87,
                                            SampleCount = 1,
                                            SampleQuality = 0,
                                            Usage = 3,
                                            BindFlags = 0,
                                            CPUAccessFlags = 0x20000,
                                            MiscFlags = 0
                                        };
                                        hr = Vtbl<CreateTexture2DFn>(_device, 5)(_device, ref tdesc, IntPtr.Zero, out _staging);
                                        if (hr < 0) { DisposeDxgi(); continue; }

                                        int gw, gh, gox, goy;
                                        byte[] seed = CaptureGdi(out gw, out gh, out gox, out goy);
                                        _lastBgra = (seed != null && seed.Length == _width * _height * 4) ? seed : new byte[_width * _height * 4];
                                        return true;
                                    }
                                    finally { SafeRelease(ref output1); }
                                }
                                finally { SafeRelease(ref output); }
                            }
                        }
                        finally { SafeRelease(ref adapter); }
                    }
                }
            }
            finally { SafeRelease(ref factory); }
            return false;
        }

        private void DisposeDxgi()
        {
            SafeRelease(ref _staging);
            SafeRelease(ref _duplication);
            SafeRelease(ref _context);
            SafeRelease(ref _device);
        }

        public void Dispose()
        {
            lock (_captureLock) { DisposeDxgi(); }
        }

        private static byte[] CaptureGdi(out int width, out int height, out int originX, out int originY)
        {
            originX = 0; originY = 0;
            width = Win32.GetSystemMetrics(Win32.SM_CXSCREEN);
            height = Win32.GetSystemMetrics(Win32.SM_CYSCREEN);
            if (width <= 0 || height <= 0) { width = 1280; height = 720; }

            IntPtr screenDc = Win32.GetDC(IntPtr.Zero);
            IntPtr memDc = Win32.CreateCompatibleDC(screenDc);
            IntPtr hBmp = Win32.CreateCompatibleBitmap(screenDc, width, height);
            IntPtr old = Win32.SelectObject(memDc, hBmp);
            try
            {
                Win32.BitBlt(memDc, 0, 0, width, height, screenDc, originX, originY, Win32.SRCCOPY | Win32.CAPTUREBLT);
                Win32.SelectObject(memDc, old);
                Win32.BITMAPINFO bmi = new Win32.BITMAPINFO();
                bmi.bmiHeader.biSize = (uint)Marshal.SizeOf(typeof(Win32.BITMAPINFOHEADER));
                bmi.bmiHeader.biWidth = width;
                bmi.bmiHeader.biHeight = -height;
                bmi.bmiHeader.biPlanes = 1;
                bmi.bmiHeader.biBitCount = 32;
                bmi.bmiHeader.biCompression = 0;
                byte[] pixels = new byte[width * height * 4];
                Win32.GetDIBits(memDc, hBmp, 0, (uint)height, pixels, ref bmi, 0);
                return pixels;
            }
            finally
            {
                Win32.DeleteObject(hBmp);
                Win32.DeleteDC(memDc);
                Win32.ReleaseDC(IntPtr.Zero, screenDc);
            }
        }

        private byte[] AcquireRawFrame(out int width, out int height, out int originX, out int originY, out string backend)
        {
            if (IsSecureDesktop()) throw new InvalidOperationException("UAC_SECURE_DESKTOP");

            if (!_forceGdi && _duplication == IntPtr.Zero)
            {
                if ((DateTime.UtcNow - _lastRebuildAttempt).TotalMilliseconds >= 250)
                {
                    _lastRebuildAttempt = DateTime.UtcNow;
                    InitDxgi();
                }
            }

            if (!_forceGdi && _duplication != IntPtr.Zero)
            {
                DXGI_OUTDUPL_FRAME_INFO info;
                IntPtr resource;
                var acquire = Vtbl<AcquireNextFrameFn>(_duplication, 8);
                int hr = acquire(_duplication, 15, out info, out resource);
                if (hr == DXGI_ERROR_ACCESS_LOST || hr == E_ACCESSDENIED)
                {
                    DisposeDxgi();
                    Thread.Sleep(60);
                    if (InitDxgi())
                    {
                        acquire = Vtbl<AcquireNextFrameFn>(_duplication, 8);
                        hr = acquire(_duplication, 30, out info, out resource);
                    }
                }
                if (hr == 0 && resource != IntPtr.Zero)
                {
                    bool hasSurface = (info.LastPresentTime != 0 || info.AccumulatedFrames > 0);
                    try
                    {
                        if (hasSurface)
                        {
                            Guid texGuid = IID_ID3D11Texture2D;
                            IntPtr tex2D = IntPtr.Zero;
                            if (Vtbl<QueryInterfaceFn>(resource, 0)(resource, ref texGuid, out tex2D) >= 0 && tex2D != IntPtr.Zero)
                            {
                                try { Vtbl<CopyResourceFn>(_context, 47)(_context, _staging, tex2D); }
                                finally { SafeRelease(ref tex2D); }
                            }
                            D3D11_MAPPED_SUBRESOURCE mapped;
                            if (Vtbl<MapFn>(_context, 14)(_context, _staging, 0, 1, 0, out mapped) >= 0)
                            {
                                try
                                {
                                    int rowBytes = _width * 4;
                                    if ((int)mapped.RowPitch == rowBytes)
                                        Marshal.Copy(mapped.pData, _lastBgra, 0, _lastBgra.Length);
                                    else
                                        for (int y = 0; y < _height; y++)
                                            Marshal.Copy(IntPtr.Add(mapped.pData, y * (int)mapped.RowPitch), _lastBgra, y * rowBytes, rowBytes);
                                }
                                finally { Vtbl<UnmapFn>(_context, 15)(_context, _staging, 0); }
                            }
                        }
                    }
                    finally
                    {
                        SafeRelease(ref resource);
                        Vtbl<ReleaseFrameFn>(_duplication, 14)(_duplication);
                    }
                    width = _width; height = _height; originX = _originX; originY = _originY;
                    backend = hasSurface ? "dxgi" : "dxgi-cached";
                    return _lastBgra;
                }
                if (hr == DXGI_ERROR_WAIT_TIMEOUT && _lastBgra != null)
                {
                    width = _width; height = _height; originX = _originX; originY = _originY;
                    backend = "dxgi-cached";
                    return _lastBgra;
                }
            }

            backend = _forceGdi ? "gdi-fallback" : "gdi-seed";
            byte[] gdi = CaptureGdi(out width, out height, out originX, out originY);
            if (_lastBgra != null && gdi.Length == _lastBgra.Length)
                Buffer.BlockCopy(gdi, 0, _lastBgra, 0, gdi.Length);
            return gdi;
        }

        private static ImageCodecInfo GetJpegCodec()
        {
            foreach (var c in ImageCodecInfo.GetImageEncoders())
                if (c.MimeType == "image/jpeg") return c;
            return null;
        }

        private static ulong ComputeHash64(byte[] bgra, int width, int height)
        {
            const int tw = 64, th = 36;
            byte[] lums = new byte[tw * th];
            ulong sumAll = 0;
            for (int ty = 0; ty < th; ty++)
            {
                int sy = (ty * height) / th;
                int rowOff = sy * width * 4;
                for (int tx = 0; tx < tw; tx++)
                {
                    int sx = (tx * width) / tw;
                    int idx = rowOff + sx * 4;
                    byte lum = (byte)((bgra[idx + 2] * 77 + bgra[idx + 1] * 150 + bgra[idx] * 29) >> 8);
                    lums[ty * tw + tx] = lum;
                    sumAll += lum;
                }
            }
            ulong h = 0;
            double globalMean = (double)sumAll / (tw * th);
            for (int by = 0; by < 8; by++)
            {
                int y0 = (by * th) / 8, y1 = ((by + 1) * th) / 8;
                for (int bx = 0; bx < 8; bx++)
                {
                    int x0 = (bx * tw) / 8, x1 = ((bx + 1) * tw) / 8;
                    int sum = 0, count = 0;
                    for (int y = y0; y < y1; y++)
                        for (int x = x0; x < x1; x++) { sum += lums[y * tw + x]; count++; }
                    if (count > 0 && ((double)sum / count) >= globalMean)
                        h |= (1UL << (by * 8 + bx));
                }
            }
            return h;
        }

        public Dictionary<string, object> Capture(int targetWidth, int targetHeight, int quality, string lastHash, bool force)
        {
            lock (_captureLock)
            {
                Stopwatch sw = Stopwatch.StartNew();
                int w, h, ox, oy;
                string backend;
                byte[] bgra = AcquireRawFrame(out w, out h, out ox, out oy, out backend);
                ulong hash64 = ComputeHash64(bgra, w, h);
                string hashHex = hash64.ToString("x16");

                double scale = Math.Min(1.0, Math.Min((double)targetWidth / w, (double)targetHeight / h));
                int outW = Math.Max(1, (int)Math.Round(w * scale));
                int outH = Math.Max(1, (int)Math.Round(h * scale));

                if (!force && !string.IsNullOrEmpty(lastHash) && lastHash == hashHex)
                {
                    sw.Stop();
                    return new Dictionary<string, object>
                    {
                        { "ok", true }, { "backend", backend }, { "captureMs", sw.ElapsedMilliseconds },
                        { "sourceWidth", w }, { "sourceHeight", h }, { "width", outW }, { "height", outH },
                        { "hash64", hashHex }, { "changed", false }
                    };
                }

                byte[] jpegBytes;
                GCHandle pin = GCHandle.Alloc(bgra, GCHandleType.Pinned);
                try
                {
                    using (Bitmap src = new Bitmap(w, h, w * 4, PixelFormat.Format32bppRgb, pin.AddrOfPinnedObject()))
                    using (Bitmap dst = new Bitmap(outW, outH, PixelFormat.Format24bppRgb))
                    using (Graphics g = Graphics.FromImage(dst))
                    {
                        g.CompositingMode = CompositingMode.SourceCopy;
                        g.InterpolationMode = InterpolationMode.Bilinear;
                        g.PixelOffsetMode = PixelOffsetMode.Half;
                        g.DrawImage(src, 0, 0, outW, outH);
                        using (MemoryStream ms = new MemoryStream(65536))
                        using (EncoderParameters eps = new EncoderParameters(1))
                        {
                            eps.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, (long)quality);
                            dst.Save(ms, CachedJpegCodec, eps);
                            jpegBytes = ms.ToArray();
                        }
                    }
                }
                finally { pin.Free(); }

                sw.Stop();
                return new Dictionary<string, object>
                {
                    { "ok", true }, { "backend", backend }, { "captureMs", sw.ElapsedMilliseconds },
                    { "sourceWidth", w }, { "sourceHeight", h }, { "originX", ox }, { "originY", oy },
                    { "width", outW }, { "height", outH }, { "hash64", hashHex }, { "changed", true },
                    { "bytes", jpegBytes.Length },
                    { "dataUrl", "data:image/jpeg;base64," + Convert.ToBase64String(jpegBytes) }
                };
            }
        }
    }

    internal sealed class HookMonitor : IDisposable
    {
        private Win32.LowLevelHookProc _mouseProc;
        private Win32.LowLevelHookProc _keyProc;
        private IntPtr _mouseHook = IntPtr.Zero, _keyHook = IntPtr.Zero;
        private uint _threadId = 0;
        private Thread _thread;
        private volatile bool _takeoverArmed = false;
        private bool _hasAnchor = false;
        private int _anchorX = 0, _anchorY = 0;
        private long _lastEscTicks = 0;
        private bool _escIsDown = false;

        public void SetTakeoverArmed(bool armed)
        {
            _takeoverArmed = armed;
            _hasAnchor = false;
        }

        public static Dictionary<string, object> FocusWindowByQuery(string query)
        {
            if (string.IsNullOrWhiteSpace(query))
                return new Dictionary<string, object> { { "ok", false }, { "error", "empty_query" } };
            string q = query.Trim().ToLowerInvariant();
            IntPtr matchedHwnd = IntPtr.Zero;
            string matchedTitle = "";

            Win32.EnumWindows(delegate (IntPtr hWnd, IntPtr lParam)
            {
                if (!Win32.IsWindowVisible(hWnd)) return true;
                StringBuilder sb = new StringBuilder(256);
                Win32.GetWindowTextW(hWnd, sb, sb.Capacity);
                string title = sb.ToString();
                if (string.IsNullOrWhiteSpace(title)) return true;

                bool hit = title.ToLowerInvariant().Contains(q);
                if (!hit)
                {
                    int pid;
                    Win32.GetWindowThreadProcessId(hWnd, out pid);
                    if (pid > 0)
                    {
                        try
                        {
                            using (var p = Process.GetProcessById(pid))
                            {
                                string pname = (p.ProcessName ?? "").ToLowerInvariant();
                                if (pname == q || pname.Contains(q)) hit = true;
                            }
                        }
                        catch { }
                    }
                }
                if (hit)
                {
                    matchedHwnd = hWnd;
                    matchedTitle = title;
                    return false;
                }
                return true;
            }, IntPtr.Zero);

            if (matchedHwnd == IntPtr.Zero)
                return new Dictionary<string, object> { { "ok", false }, { "error", "window_not_found" } };

            if (Win32.IsIconic(matchedHwnd)) Win32.ShowWindow(matchedHwnd, Win32.SW_RESTORE);
            IntPtr fg = Win32.GetForegroundWindow();
            uint fgTid = fg != IntPtr.Zero ? (uint)Win32.GetWindowThreadProcessId(fg, IntPtr.Zero) : 0;
            uint curTid = Win32.GetCurrentThreadId();
            bool attached = false;
            try
            {
                if (fgTid != 0 && fgTid != curTid) attached = Win32.AttachThreadInput(curTid, fgTid, true);
                Win32.BringWindowToTop(matchedHwnd);
                Win32.SetForegroundWindow(matchedHwnd);
            }
            finally { if (attached) Win32.AttachThreadInput(curTid, fgTid, false); }

            return new Dictionary<string, object> { { "ok", true }, { "title", matchedTitle } };
        }

        public void Start()
        {
            _mouseProc = MouseCallback;
            _keyProc = KeyCallback;
            ManualResetEvent ready = new ManualResetEvent(false);
            _thread = new Thread(() =>
            {
                _threadId = Win32.GetCurrentThreadId();
                IntPtr hMod = Win32.GetModuleHandleW(null);
                _mouseHook = Win32.SetWindowsHookExW(Win32.WH_MOUSE_LL, _mouseProc, hMod, 0);
                _keyHook = Win32.SetWindowsHookExW(Win32.WH_KEYBOARD_LL, _keyProc, hMod, 0);
                ready.Set();
                Win32.MSG msg;
                while (Win32.GetMessageW(out msg, IntPtr.Zero, 0, 0) > 0) { }
                if (_mouseHook != IntPtr.Zero) Win32.UnhookWindowsHookEx(_mouseHook);
                if (_keyHook != IntPtr.Zero) Win32.UnhookWindowsHookEx(_keyHook);
            });
            _thread.IsBackground = true;
            _thread.Start();
            ready.WaitOne(2000);
        }

        private IntPtr MouseCallback(int nCode, IntPtr wParam, IntPtr lParam)
        {
            if (nCode >= 0 && _takeoverArmed && wParam.ToInt32() == Win32.WM_MOUSEMOVE)
            {
                var ms = (Win32.MSLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(Win32.MSLLHOOKSTRUCT));
                if ((ms.flags & (Win32.LLMHF_INJECTED | Win32.LLMHF_LOWER_IL_INJECTED)) == 0)
                {
                    if (!_hasAnchor) { _anchorX = ms.pt.x; _anchorY = ms.pt.y; _hasAnchor = true; }
                    else
                    {
                        double dist = Math.Sqrt(Math.Pow(ms.pt.x - _anchorX, 2) + Math.Pow(ms.pt.y - _anchorY, 2));
                        if (dist > 25.0)
                        {
                            _takeoverArmed = false;
                            _hasAnchor = false;
                            JsonOut.Emit(new { @event = "physical_mouse_move", distance = Math.Round(dist, 1), x = ms.pt.x, y = ms.pt.y });
                        }
                    }
                }
            }
            return Win32.CallNextHookEx(_mouseHook, nCode, wParam, lParam);
        }

        private IntPtr KeyCallback(int nCode, IntPtr wParam, IntPtr lParam)
        {
            if (nCode >= 0)
            {
                int msg = wParam.ToInt32();
                var kb = (Win32.KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(Win32.KBDLLHOOKSTRUCT));
                if (kb.vkCode == Win32.VK_ESCAPE && (kb.flags & Win32.LLKHF_INJECTED) == 0)
                {
                    if (msg == Win32.WM_KEYUP || msg == Win32.WM_SYSKEYUP) _escIsDown = false;
                    else if ((msg == Win32.WM_KEYDOWN || msg == Win32.WM_SYSKEYDOWN) && !_escIsDown)
                    {
                        _escIsDown = true;
                        long now = Stopwatch.GetTimestamp() * 1000L / Stopwatch.Frequency;
                        if (_lastEscTicks > 0 && (now - _lastEscTicks) <= 450)
                        {
                            _lastEscTicks = 0;
                            JsonOut.Emit(new { @event = "double_esc_kill" });
                        }
                        else _lastEscTicks = now;
                    }
                }
            }
            return Win32.CallNextHookEx(_keyHook, nCode, wParam, lParam);
        }

        public void Dispose()
        {
            if (_threadId != 0) Win32.PostThreadMessageW(_threadId, 0x0012, IntPtr.Zero, IntPtr.Zero);
        }
    }

    internal static class Program
    {
        private static int GetInt(Dictionary<string, object> dict, string key, int def)
        {
            object val;
            if (dict != null && dict.TryGetValue(key, out val) && val != null) return Convert.ToInt32(val);
            return def;
        }

        private static bool GetBool(Dictionary<string, object> dict, string key, bool def)
        {
            object val;
            if (dict != null && dict.TryGetValue(key, out val) && val != null) return Convert.ToBoolean(val);
            return def;
        }

        private static string GetStr(Dictionary<string, object> dict, string key, string def)
        {
            object val;
            if (dict != null && dict.TryGetValue(key, out val) && val != null) return Convert.ToString(val);
            return def;
        }

        private static UiaActiveWindow _probedView = null;
        private static readonly object _uiaLock = new object();

        [MTAThread]
        public static int Main(string[] args)
        {
            Console.InputEncoding = Encoding.UTF8;
            Console.OutputEncoding = new UTF8Encoding(false);
            Win32.SetProcessDpiAwarenessContext(Win32.DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);

            if (args.Length > 0 && args[0] == "--self-test")
            {
                using (var cap = new DxgiCapturer())
                {
                    cap.Capture(1280, 720, 74, null, true);
                    var frame = cap.Capture(1280, 720, 74, null, true);
                    Stopwatch uiaSw = Stopwatch.StartNew();
                    object snap = null;
                    try
                    {
                        var v = new UiaActiveWindow(Process.GetCurrentProcess().Id);
                        v.Walk();
                        snap = new { window = v.window, count = v.controls.Count };
                    }
                    catch { snap = new { count = 0 }; }
                    uiaSw.Stop();
                    JsonOut.Emit(new
                    {
                        ok = true,
                        capture = new { backend = frame["backend"], captureMs = frame["captureMs"], bytes = frame["bytes"], width = frame["width"], height = frame["height"], hash64 = frame["hash64"] },
                        uiaMs = uiaSw.ElapsedMilliseconds,
                        uia = snap
                    });
                }
                return 0;
            }

            using (var capturer = new DxgiCapturer())
            using (var hooks = new HookMonitor())
            {
                if (Array.IndexOf(args, "--with-hooks") >= 0) hooks.Start();
                ThreadPool.QueueUserWorkItem(delegate
                {
                    try { capturer.Capture(1280, 720, 74, null, true); } catch { }
                });
                JsonOut.Emit(new { @event = "ready", pid = Process.GetCurrentProcess().Id });

                string line;
                while ((line = Console.In.ReadLine()) != null)
                {
                    if (line.Length == 0) continue;
                    Dictionary<string, object> req;
                    try { req = JsonOut.Parse(line); }
                    catch { continue; }

                    object idObj = null;
                    if (req != null) req.TryGetValue("id", out idObj);
                    string cmd = GetStr(req, "cmd", "");

                    if (cmd == "quit")
                    {
                        JsonOut.Emit(new { id = idObj, res = new Dictionary<string, object> { { "ok", true } } });
                        return 0;
                    }
                    if (cmd == "ping")
                    {
                        JsonOut.Emit(new { id = idObj, res = new Dictionary<string, object> { { "ok", true }, { "pong", true } } });
                        continue;
                    }
                    if (cmd == "arm_takeover")
                    {
                        hooks.SetTakeoverArmed(GetBool(req, "armed", false));
                        JsonOut.Emit(new { id = idObj, res = new Dictionary<string, object> { { "ok", true } } });
                        continue;
                    }

                    var capturedId = idObj;
                    var capturedReq = req;
                    var capturedCmd = cmd;
                    ThreadPool.QueueUserWorkItem(delegate
                    {
                        try
                        {
                            object res;
                            switch (capturedCmd)
                            {
                                case "focus":
                                    lock (_uiaLock)
                                    {
                                        FocusInfo info = null;
                                        try { info = UiaActiveWindow.Focus(GetInt(capturedReq, "self", Process.GetCurrentProcess().Id)); }
                                        catch { }
                                        res = new Dictionary<string, object> { { "ok", true }, { "focus", info } };
                                    }
                                    break;
                                case "snapshot":
                                    lock (_uiaLock)
                                    {
                                        _probedView = null;
                                        int self = GetInt(capturedReq, "self", Process.GetCurrentProcess().Id);
                                        try
                                        {
                                            var view = new UiaActiveWindow(self);
                                            view.Walk();
                                            res = view.Active()
                                                ? (object)new Dictionary<string, object> { { "ok", true }, { "window", view.window }, { "controls", view.controls } }
                                                : new Dictionary<string, object> { { "ok", false } };
                                        }
                                        catch { res = new Dictionary<string, object> { { "ok", false } }; }
                                    }
                                    break;
                                case "probe":
                                    lock (_uiaLock)
                                    {
                                        _probedView = null;
                                        int self = GetInt(capturedReq, "self", Process.GetCurrentProcess().Id);
                                        string win = GetStr(capturedReq, "window", "");
                                        int px = GetInt(capturedReq, "x", 0), py = GetInt(capturedReq, "y", 0);
                                        try
                                        {
                                            var view = new UiaActiveWindow(self);
                                            if (view.window != win)
                                            {
                                                res = new Dictionary<string, object> { { "ok", false } };
                                            }
                                            else
                                            {
                                                view.Probe(px, py);
                                                if (!view.Active())
                                                    res = new Dictionary<string, object> { { "ok", false } };
                                                else
                                                {
                                                    if (GetBool(capturedReq, "hold", false)) _probedView = view;
                                                    res = new Dictionary<string, object> { { "ok", true }, { "window", view.window }, { "controls", view.controls } };
                                                }
                                            }
                                        }
                                        catch { res = new Dictionary<string, object> { { "ok", false } }; }
                                    }
                                    break;
                                case "invoke":
                                    lock (_uiaLock)
                                    {
                                        bool pressed = false;
                                        try { pressed = _probedView != null && _probedView.Press(); }
                                        catch { pressed = false; }
                                        finally { _probedView = null; }
                                        res = new Dictionary<string, object> { { "ok", true }, { "pressed", pressed } };
                                    }
                                    break;
                                case "capture":
                                    res = capturer.Capture(
                                        GetInt(capturedReq, "width", 1280),
                                        GetInt(capturedReq, "height", 720),
                                        GetInt(capturedReq, "quality", 74),
                                        GetStr(capturedReq, "lastHash", null),
                                        GetBool(capturedReq, "force", false));
                                    break;
                                case "focus_window":
                                    res = HookMonitor.FocusWindowByQuery(GetStr(capturedReq, "query", ""));
                                    break;
                                default:
                                    res = new Dictionary<string, object> { { "ok", false }, { "error", "unknown_cmd" } };
                                    break;
                            }
                            JsonOut.Emit(new { id = capturedId, res });
                        }
                        catch (Exception ex)
                        {
                            JsonOut.Emit(new { id = capturedId, res = new Dictionary<string, object> { { "ok", false }, { "error", ex.Message } } });
                        }
                    });
                }
            }
            return 0;
        }
    }
}
