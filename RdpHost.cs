using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using System.Web.Script.Serialization;

class Desktop : AxHost {
    public Desktop() : base("8B918B82-7985-4C24-89DF-C33AD2BBFBCD") {}
    public dynamic Client { get { return GetOcx(); } }
}
class Request {
    public string parent, host, user;
    public int port, x,y,w,h;
    public bool visible, confirmParent;
}
class RdpHost : Form {
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool MoveWindow(IntPtr hwnd,int x,int y,int w,int h,bool redraw);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr hwnd);
    readonly Desktop desktop=new Desktop();
    [DllImport("user32.dll")] static extern IntPtr SetParent(IntPtr child,IntPtr parent);
    IntPtr parent;
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    readonly System.Windows.Forms.Timer poll=new System.Windows.Forms.Timer();
    dynamic client;
    bool connected;
    protected override CreateParams CreateParams {
        get {
            var cp=base.CreateParams;
            cp.Parent=parent;
            cp.Style=(cp.Style & ~unchecked((int)0x80000000)) | 0x40000000;
            return cp;
        }
    }
    void LayoutPane(Request req) {
        if(!String.IsNullOrEmpty(req.parent)){
            var target=new IntPtr(long.Parse(req.parent));
            if(target!=parent && IsWindow(target)){
                SetParent(Handle,target);
                if(GetParent(Handle)==target)parent=target;
            }
        }
        if(req.confirmParent)Console.WriteLine(GetParent(Handle).ToString()==req.parent?"MOVED":"REJECTED");
        if(!req.visible){Hide();return;}
        MoveWindow(Handle,req.x,req.y,req.w,req.h,true);
        if(!Visible) Show();
    }
    static void Fail(Exception e) {
        Console.WriteLine("ERROR "+e.GetBaseException().Message);
        Environment.Exit(1);
    }
    public RdpHost(Request req) {
        parent=new IntPtr(long.Parse(req.parent));
        FormBorderStyle=FormBorderStyle.None;
        ShowInTaskbar=false;
        TopLevel=false;
        AutoScaleMode=AutoScaleMode.None;
        Size=new Size(1000,680);
        desktop.Dock=DockStyle.Fill;
        Controls.Add(desktop);
        Show();
        if(GetParent(Handle)!=parent)throw new Exception("RDP parent unavailable");
        client=desktop.Client;
        client.Server=req.host;
        if(!String.IsNullOrEmpty(req.user)) client.UserName=req.user;
        client.DesktopWidth=Math.Max(1024,Math.Min(req.w,4096));
        client.DesktopHeight=Math.Max(768,Math.Min(req.h,2160));
        client.ColorDepth=32;
        dynamic settings=client.AdvancedSettings7;
        settings.RDPPort=req.port;
        settings.SmartSizing=true;
        settings.EnableCredSspSupport=true;
        settings.AuthenticationLevel=2;
        settings.RedirectClipboard=false;
        LayoutPane(req);
        var reader=new Thread(Read);
        reader.IsBackground=true;
        reader.Start();
        poll.Interval=400;
        poll.Tick+=(o,e)=>{
            if(!IsWindow(parent)){Application.ExitThread();return;}
            int state=(int)client.Connected;
            if(state==1&&!connected){connected=true;Console.WriteLine("READY");}
            if(state==0){Console.WriteLine("CLOSED "+client.ExtendedDisconnectReason);Application.ExitThread();}
        };
        Console.WriteLine("EMBEDDED");
        client.Connect();
        poll.Start();
    }
    void Read() {
        try {
            string line;
            while((line=Console.ReadLine())!=null){
                var req=json.Deserialize<Request>(line);
                BeginInvoke((Action)(()=>LayoutPane(req)));
            }
            BeginInvoke((Action)(()=>Application.ExitThread()));
        } catch { Environment.Exit(0); }
    }
    [STAThread] static void Main() {
        try {
            SetProcessDpiAwarenessContext(new IntPtr(-4));
            Console.InputEncoding=System.Text.Encoding.UTF8;
            Console.OutputEncoding=new System.Text.UTF8Encoding(false);
            Application.ThreadException+=(s,e)=>Fail(e.Exception);
            var req=new JavaScriptSerializer().Deserialize<Request>(Console.ReadLine());
            using(var host=new RdpHost(req)) Application.Run();
        }catch(Exception e){Fail(e);}
    }
}
