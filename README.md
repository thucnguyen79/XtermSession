# Xterm Session 0.6.2

## Quản lý tab và cửa sổ

Nhấp chuột phải **trên tên tab** để mở menu. Chuột phải trong nội dung terminal vẫn dùng để dán theo cài đặt của bạn.

- **Tách sang cửa sổ mới** chuyển tab sang cửa sổ riêng. Nút mũi tên trên thanh công cụ cũng tách tab đang chọn.
- **Gộp về cửa sổ chính** đưa một tab trở về cửa sổ ứng dụng mở sớm nhất còn hoạt động.
- **Chuyển đến cửa sổ** liệt kê số cửa sổ và tên tab đang xem. Bạn cũng có thể kéo tab đến thanh tab của cửa sổ khác hoặc kéo trong cùng thanh để sắp xếp lại. Vạch màu chỉ vị trí thả.
- **Gộp tất cả cửa sổ vào đây** đưa các tab từ những cửa sổ còn lại về cửa sổ gọi lệnh. Nếu cửa sổ trống, hãy nhấp chuột phải vào khoảng trống trên thanh tab.

Ứng dụng giữ tiến trình, lịch sử cuộn trong giới hạn đã cấu hình, kết nối và đường dẫn SFTP khi chuyển. VNC di chuyển cả khung hình và bộ giải mã. RDP cần Windows cho phép chạy RdpHost.exe. Cửa sổ nguồn tự đóng khi chuyển hết tab sang cửa sổ có sẵn. Khi tách tab cuối cùng sang cửa sổ mới, cửa sổ gốc vẫn mở để có thể gộp lại.

Nếu một tab đang kết nối, đang ghi macro, truyền ZMODEM hoặc cửa sổ đang mở hộp thoại, ứng dụng giữ tab tại chỗ. Hãy hoàn tất thao tác rồi thử gộp lại. Đóng ứng dụng để cập nhật vẫn kết thúc các kết nối đang chạy.

Khi phiên terminal kết thúc, nhấn **Enter** để kết nối lại tại vị trí tab hiện tại. Với các giao thức có nút **Kết nối lại**, nút này cũng dùng lại vị trí tab.

## Tùy chỉnh quy tắc tô màu

Mở **Cài đặt → Tùy chỉnh tô màu terminal** hoặc **Shift + chuột phải → Tô màu cú pháp → Tùy chỉnh quy tắc**.

1. Chọn một trong 11 nhóm có sẵn hoặc bấm **Thêm nhóm**. Có thể nhân đôi, bật tắt, đổi tên hoặc xóa nhóm.
2. Với **Từ khóa**, nhập các cụm như `deploy OK, build passed` cách nhau bằng dấu phẩy hoặc xuống dòng. Chế độ này tìm chuỗi nguyên văn, kể cả trong từ dài hơn. Với **Regex**, dùng biểu thức JavaScript như `\bHTTP [45]\d{2}\b` không kèm dấu gạch chéo bao ngoài. Mặc định không phân biệt hoa thường.
3. Chọn màu cho nền sáng và tối. Dán văn bản thử vào **Xem trước**. Di chuột trên đoạn có màu để xem tên nhóm. Khi hai nhóm khớp cùng đoạn, nhóm ở trên được ưu tiên. Dùng mũi tên để đổi thứ tự.
4. Chọn **Đầy đủ**, **Nhật ký** hoặc **Tắt**. Chế độ Nhật ký chỉ dùng nhóm được đánh dấu **Dùng cả trong Nhật ký**. Bấm **Lưu cho mọi phiên** để áp dụng ngay cho các tab terminal hiện tại và đặt mặc định cho các phiên mở sau trên cùng hồ sơ ứng dụng. Các quy tắc lưu cục bộ, chưa có trong tệp JSON xuất phiên.
5. **Hủy** bỏ thay đổi chưa lưu. **Khôi phục ban đầu** nạp lại 11 nhóm gốc để xem trước khi lưu. Nếu regex quá chậm khiến tô màu tạm dừng, hãy sửa hoặc tắt nhóm đó rồi lưu lại.

## Tô màu terminal

Mặc định **Đầy đủ** nhận diện biến, từ khóa shell, lệnh thông dụng, địa chỉ IP, MAC, đường dẫn, trạng thái và lỗi SSH. Bấm **Shift + chuột phải → Tô màu cú pháp** để đổi cho tab hiện tại. Để lưu mặc định, mở **Cài đặt → Chuột, phím tắt và cảnh báo dán → Tô màu đầu ra**. Các lựa chọn đã lưu được giữ lại. Màu được áp dụng theo mẫu văn bản trên màn hình terminal chính, không thay đổi dữ liệu gửi đến máy chủ, nội dung sao chép hay log.

## Thao tác nhanh trong terminal

- Kéo đường dọc giữa thanh bên và terminal. Ứng dụng nhớ chiều rộng khi mở lại. Có thể chọn đường phân cách bằng Tab rồi dùng ← hoặc →. Nhấp đúp để trở về 288 px.
- Bôi đen để tự sao chép. Dán bằng chuột phải, chuột giữa, Shift+Insert hoặc Ctrl+Shift+V. Ctrl+V mặc định gửi ký tự điều khiển tới shell.
- Dùng **Shift + chuột phải**, Shift+F10 hoặc nút **…** để mở menu. Tại đây có sao chép toàn bộ vùng cuộn, sao chép vùng chọn dạng RTF, phông chữ, tô màu log, IP và đường dẫn, toàn màn hình, xóa lịch sử cuộn, đặt lại terminal, macro, lệnh đặc biệt và nhật ký sự kiện của tab.
- Ctrl+Shift+C sao chép vùng chọn. Ctrl+Shift+F tìm kiếm. Ctrl+Space mở macro. Ctrl+Shift+S lưu TXT. Chọn **Lưu định dạng RTF** trong menu để giữ định dạng. Ctrl+Shift+P mở hộp thoại in, có thể chọn Microsoft Print to PDF nếu có.
- **Cài đặt → Chuột, phím tắt và cảnh báo dán** áp dụng mặc định. **… → Cài đặt tab này** chỉnh riêng phiên đang mở. Tắt dán bằng chuột phải để luôn mở menu. Nhấn tổ hợp mới trong ô phím dán hoặc Backspace để đặt lại.
- Trước khi dán, có thể sửa nội dung hoặc hủy nếu ứng dụng phát hiện xuống dòng, ký tự dễ nhầm hoặc ẩn, chuyển dữ liệu vào trình thông dịch, ghi vào hồ sơ shell, giải nén vào thư mục hệ thống hay URL HTTP hoặc rút gọn. Sáu nhóm cảnh báo có thể bật tắt độc lập. Các mẫu nhận diện có thể bỏ sót lệnh nguy hiểm.
- **Ghi đầu ra vào tệp** ghi nối tiếp cho đến khi dừng hoặc ngắt kết nối. Tệp log có thể chứa dữ liệu nhạy cảm. **Nhật ký sự kiện** giữ tối đa 300 sự kiện gần nhất của tab.

## Theo dõi và quản lý

- Thanh thông số ở dưới terminal tự hiện trên SSH và shell cục bộ. Bấm biểu tượng nhịp hoạt động để ẩn hoặc hiện. Ứng dụng ghi nhớ lựa chọn theo hồ sơ phiên hoặc loại shell. Trên SSH Linux, tab đang xem mở kênh exec riêng để lấy hai mẫu đầu cách nhau khoảng một giây, sau đó cập nhật mỗi 5 giây. Cần quyền đọc /proc và các tiện ích hệ thống. CPU và tốc độ mạng cần hai lần đo. Terminal cục bộ hiển thị CPU, RAM, tên máy, người dùng và thời gian chạy của Windows.
- **Quản lý phiên và cấu hình** cho phép chuyển tab, mở thêm phiên, ngắt hoặc kết nối lại. Chọn **Quản lý cấu hình** để tạo bản JSON, xem trước khi nhập, mở thư mục configs trong Explorer hoặc đưa bản cũ vào Thùng rác. Bản JSON chứa hồ sơ phiên, nhóm và tùy chọn giao diện. Mật khẩu, khóa riêng và macro nằm ngoài bản sao này.
- Trong khung SFTP, dùng chuột phải trên tệp hoặc thư mục để sao chép đường dẫn, đổi tên hoặc xóa. Dùng menu thư mục để tạo thư mục hoặc tệp trống.
- Trên SSH hoặc Serial có hỗ trợ ZMODEM, chọn **Gửi tệp ZMODEM**, chọn tệp rồi chạy `rz` ở đầu bên kia. Để tải xuống, chọn **Nhận tệp ZMODEM**, chạy `sz tên_tệp` ở đầu bên kia và chọn nơi lưu. Mỗi tệp tối đa 64 MiB. Sau 2 phút không có dữ liệu, ứng dụng hủy chờ.

## Thanh bên

- Mỗi phiên chiếm một dòng. Rê chuột hoặc dùng Tab để hiện các nút yêu thích, sửa và xóa. Di chuột lên tên bị rút gọn để xem tên đầy đủ.
- Bấm tiêu đề **Quản lý phiên** hoặc **SFTP** để thu gọn và mở lại từng khung. Khung SFTP xuất hiện khi phiên SSH đang chọn hỗ trợ SFTP. Thu gọn không ngắt kết nối.
- Khi cả hai khung đang mở, kéo thanh ngang giữa chúng lên hoặc xuống. Nhấp đúp để chia đều. Có thể dùng Tab để chọn thanh ngang rồi nhấn ↑ hoặc ↓. Ứng dụng ghi nhớ tỉ lệ và trạng thái thu gọn.

## Nhập từ MobaXterm

Bấm biểu tượng hai mũi tên cạnh **Quản lý phiên**, chọn **Nhập JSON / MobaXterm**, mở tệp `.mxtsessions`, xem danh sách rồi bấm **Nhập**. Phiên SSH trong Bookmarks được nhập với tên, nhóm, máy chủ, cổng và tên đăng nhập. Phiên trùng được bỏ qua. Không tự kết nối, nhập mật khẩu, macro, lệnh khởi động hay cấu hình tunnel.

Ứng dụng chỉ đối chiếu đường dẫn khóa dạng `_ProfileDir_` trong .ssh và Downloads với tên khóa id_* hoặc tệp .pem đã tồn tại. Không sao chép nội dung khóa. Nếu gặp khóa công khai .pub hoặc không xác định được đường dẫn, hãy chọn khóa riêng tương ứng trong hộp sửa phiên trước khi kết nối.

Mở **XtermSession.exe** trên Windows x64. Bấm **Phiên mới**, chọn giao thức, nhập cấu hình rồi chọn **Lưu phiên**. Bấm tên phiên ở cột trái để kết nối. Tìm theo tên, giao thức, nhóm hoặc địa chỉ.

| Giao thức | Cổng gợi ý | Cách sử dụng |
|---|---|---|
| SSH | 22 | Terminal, SFTP bên cạnh, jump host và chuyển tiếp cổng |
| RDP | 3389 | Màn hình Windows trong tab. Có thể điền DOMAIN\\user. Xác thực qua Microsoft RDP Client Control |
| VNC | 5900 | Nhập cổng TCP của máy chủ, ví dụ 5901 cho màn hình số 1. Nhập mật khẩu khi mở |
| Telnet | 23 | Terminal văn bản, thương lượng echo, loại terminal và kích thước cửa sổ |
| Serial | COM | Chọn hoặc nhập cổng. Mặc định 9600 baud, 8 bit, không parity, 1 stop bit. Hỗ trợ RTS/CTS và XON/XOFF |
| SFTP | 22 | Tab quản lý tệp độc lập, không mở shell. Hỗ trợ jump host, khóa riêng và sửa tệp UTF-8 |
| FTP | 21 | Duyệt thư mục và tải tệp hai chiều ở chế độ thụ động |
| FTPS | 21 hoặc 990 | Chọn Explicit hoặc Implicit, sử dụng chứng chỉ được máy khách tin cậy |

Trong tab tệp, bấm thư mục để mở hoặc gõ đường dẫn rồi nhấn Enter. Các nút phía trên dùng để lên thư mục cha, tải lại và tải lên. Mũi tên bên phải từng tệp dùng để tải xuống. Bấm tên tệp FTP/FTPS cũng sẽ tải xuống. Chỉ các tab terminal hỗ trợ macro và gửi lệnh đồng thời.

Kho tài khoản dùng cho SSH, SFTP và FTPS. Tránh nhập bí mật qua Telnet và FTP vì dữ liệu truyền dạng rõ. Chỉ dùng VNC trên mạng riêng đáng tin cậy hoặc VPN. Ứng dụng không tự tạo đường hầm VNC. RDP cần Windows có Microsoft RDP Client Control phiên bản 10 và .NET Framework 4.x. Giữ tệp RdpHost.exe trong resources/app khi sao chép ứng dụng.

## Điểm mới trong v0.4

### Tệp và thư mục

- Kéo một hay nhiều tệp từ Windows Explorer vào danh sách SFTP, FTP hoặc FTPS. Kiểm tra thư mục đích rồi xác nhận. Tệp trùng tên sẽ bị ghi đè. Chưa hỗ trợ kéo cả thư mục.
- Để tải xuống, kéo tên một tệp sang Explorer và giữ chuột cho đến khi tải xong bản tạm. Ứng dụng lưu tệp trong thư mục tạm của Windows, dọn sau 30 phút hoặc khi thoát bình thường. Dùng nút tải xuống cho tệp lớn hoặc nếu đã nhả chuột trước khi quá trình tải kết thúc.
- Trong phiên SSH, khung SFTP theo đường dẫn do shell gửi qua OSC 7. Bấm biểu tượng liên kết để bật hoặc tắt. Nếu Bash không gửi OSC 7, chọn bật thông báo Bash khi đang ở dấu nhắc trống và xem lệnh trước khi áp dụng. Lệnh chỉ tác động đến phiên Bash hiện tại. Với shell khác, hãy sử dụng hỗ trợ OSC 7 của shell. Đồng bộ một chiều từ terminal sang SFTP.
- Bấm tệp văn bản trong SFTP để sửa bằng CodeMirror. Chọn ngôn ngữ nếu phần mở rộng không phản ánh nội dung. Dùng Ctrl+F để tìm và Ctrl+S để lưu. Trước khi ghi, trình sửa đọc lại tệp để kiểm tra thay đổi và hỏi xác nhận. Chỉ hỗ trợ UTF-8 tối đa 1 MiB. Nên giữ bản sao cho các tệp quan trọng.

### Tab và workspace

- Nhấn **Workspace**, đặt tên và lưu. Bấm **Mở** trong danh sách để khôi phục ở cửa sổ mới. Workspace nhớ thứ tự, bố cục, tab đang chọn và trạng thái thanh bên. Shell cục bộ khởi động mới, các phiên đã lưu chờ bấm **Kết nối**. Workspace chỉ lưu tham chiếu phiên hoặc tên shell, không lưu tiến trình, mật khẩu hay nội dung terminal. Phiên đã xóa được bỏ qua.
- Bấm ngôi sao để ghim hoặc bỏ ghim phiên. Dùng biểu tượng lịch sử để xem 150 lần kết nối mạng và Serial gần nhất, mở lại hoặc xóa lịch sử. Chỉ lưu mã phiên, thời gian và kết quả. Nếu đổi tên cấu hình, lịch sử sẽ hiện tên mới. Yêu thích, lịch sử và workspace chỉ lưu trên máy hiện tại.
- Trong **Cài đặt**, chọn chủ đề Đêm xanh, Than chì, Đại dương hoặc Ban ngày, phông chữ, cỡ chữ, màu nền terminal, màu chữ và màu con trỏ. Cài đặt hiển thị có trong JSON xuất ra. Phông chữ phụ thuộc vào máy Windows.

## Phê duyệt riêng RdpHost.exe trong Windows Application Control

Khi RDP báo lỗi khởi động, mở **Event Viewer → Applications and Services Logs → Microsoft → Windows → CodeIntegrity → Operational**. Tìm sự kiện **3077** trùng thời điểm thử và ghi lại đường dẫn tệp cùng mã chính sách. Sự kiện này xác nhận App Control đã chặn tệp. [Hướng dẫn chẩn đoán của Microsoft](https://learn.microsoft.com/windows/security/application-security/application-control/app-control-for-business/operations/appcontrol-debugging-and-troubleshooting)

1. Từ thư mục chứa `XtermSession.exe`, xác định đúng tệp trợ giúp của bản sẽ chạy. Gửi quản trị viên tệp đã xác minh nguồn gốc, kết quả SHA-256 và mã chính sách từ sự kiện 3077.

   ```powershell
   $rdpHelper = Resolve-Path -LiteralPath './resources/app/RdpHost.exe'
   Get-FileHash -LiteralPath $rdpHelper.Path -Algorithm SHA256
   Get-AuthenticodeSignature -LiteralPath $rdpHelper.Path | Select-Object Status
   ```

2. Trong **App Control for Business Wizard**, quản trị viên chọn **New Policy → Supplemental Policy** và XML của chính sách cơ sở đang chặn, nếu chính sách đó hỗ trợ bổ sung. Trong **Custom Rules**, tạo quy tắc **Allow** theo **File Hash** từ tệp `RdpHost.exe` đã xác minh. Wizard tính hash dùng trong chính sách từ tệp tham chiếu. SHA-256 ở bước 1 dùng để đối chiếu khi bàn giao. Bản dựng có nội dung tệp khác cần được duyệt lại. [Tạo chính sách bổ sung và quy tắc theo hash](https://learn.microsoft.com/windows/security/application-security/application-control/app-control-for-business/design/appcontrol-wizard-create-supplemental-policy)
3. Triển khai cho máy thử qua kênh quản lý của tổ chức, chẳng hạn Intune. Nếu chính sách cơ sở yêu cầu ký chính sách bổ sung, không hỗ trợ bổ sung hoặc có quy tắc **Deny** áp dụng cho tệp, quản trị viên xử lý điều kiện đó theo quy trình phê duyệt của tổ chức. [Triển khai qua Intune](https://learn.microsoft.com/en-us/intune/intune-service/protect/endpoint-security-app-control-policy) · [Cách nhiều chính sách cùng áp dụng](https://learn.microsoft.com/windows/security/application-security/application-control/app-control-for-business/design/deploy-multiple-appcontrol-policies)
4. Sau khi chính sách có hiệu lực, mở một tab RDP mới. Nếu vẫn bị chặn, gửi sự kiện 3077 mới nhất cho quản trị viên để đối chiếu chính sách và đường dẫn tệp.

### Kiểm thử tách và gộp trên phiên RDP thật

1. Kết nối tới máy Windows thử nghiệm trong Xterm Session. Mở Notepad trên máy từ xa và gõ một dòng để kiểm tra trạng thái phiên.
2. Trên máy chạy Xterm Session, ghi lại PID và kết nối TCP của `RdpHost.exe` đến máy thử. Nếu có nhiều phiên, đối chiếu `RemoteAddress` và `RemotePort` để chọn đúng kết nối.

   ```powershell
   Get-Process -Name RdpHost | ForEach-Object {
     Get-NetTCPConnection -OwningProcess $_.Id -State Established |
       Select-Object OwningProcess, LocalAddress, LocalPort, RemoteAddress, RemotePort, CreationTime
   }
   ```

3. Nhấp chuột phải vào **tên tab → Tách sang cửa sổ mới**. Xác nhận Notepad vẫn mở, gõ thêm một dòng và chạy lại lệnh đối chiếu. Sau đó chọn **Gộp về cửa sổ chính** và lặp lại kiểm tra.
4. Đạt khi cả ba lần ghi nhận đều có cùng PID, địa chỉ và cổng TCP hai đầu, cùng `CreationTime`. Notepad phải giữ nội dung và phiên không hiện lại màn hình đăng nhập. Lệnh `npm run rdp` chỉ kiểm tra khởi động trình trợ giúp và bắt tay cục bộ. Để xác nhận giữ kết nối khi chuyển tab, cần thực hiện phép thử trên máy Windows thật như trên.

## Nâng cấp từ v0.1 đến v0.3

Đóng bản cũ và mở bản mới với cùng tài khoản Windows và thư mục dữ liệu. Ứng dụng đọc các hồ sơ SSH cũ chưa có nhóm vào mục **Chưa phân nhóm**. Có thể tiếp tục nhập mật khẩu thủ công. Không cần tạo kho để truy cập terminal cục bộ.

### Kho đăng nhập và mật khẩu chính

1. Nhấn **Kho đăng nhập → Thiết lập** ở cột trái. Nhập mật khẩu chính ít nhất 12 ký tự và xác nhận. Giữ bản sao mật khẩu ở nơi an toàn vì ứng dụng không có chức năng khôi phục.
2. Chọn **Thêm tài khoản**. Nhập tên gợi nhớ, tên đăng nhập và mật khẩu SSH hoặc cụm mật khẩu của khóa riêng.
3. Mở kho trước khi tạo hoặc sửa phiên SSH. Chọn tài khoản trong **Thông tin đăng nhập**. Với xác thực bằng khóa, chọn thêm đường dẫn khóa riêng. Mật khẩu máy trung gian vẫn nhập riêng khi kết nối.
4. Mở kho để chỉnh sửa hoặc xóa tài khoản, đổi mật khẩu chính hoặc khóa ngay. Sửa tài khoản ảnh hưởng đến mọi phiên liên kết trong lần kết nối kế tiếp. Gỡ các liên kết trước khi xóa. Khi sửa tài khoản, để trống mật khẩu để giữ nguyên giá trị.

Kho dùng chung giữa các cửa sổ. Kho tự khóa khi Windows khóa màn hình, máy ngủ hoặc sau 15 phút kể từ lần mở, cập nhật hoặc dùng tài khoản. Khóa kho không ngắt SSH và không khóa giao diện. Tệp vault.json trong thư mục dữ liệu dùng AES-256-GCM với khóa dẫn xuất bằng scrypt. Cấu hình phiên, thông điệp và macro vẫn ở dạng rõ. Tránh ghi bí mật vào các trường này.

### Nhóm và chuyển cấu hình

- Nhấn biểu tượng thư mục có dấu cộng cạnh **Quản lý phiên** để tạo, đổi tên hoặc xóa nhóm. Chọn nhóm khi sửa hoặc thêm phiên. Xóa nhóm giữ lại các phiên. Nhấn tiêu đề nhóm để thu gọn. Có thể tìm theo nhóm, tên phiên hoặc máy chủ.
- Nhấn biểu tượng hai mũi tên cạnh **Quản lý phiên** để xuất hoặc nhập JSON của Xterm Session (tối đa 10 MiB). Tệp gồm nhóm, phiên của cả 8 giao thức, máy trung gian, tunnel và cài đặt. Địa chỉ máy chủ và tên tài khoản nhập thủ công có thể đọc trực tiếp trong tệp.
- Xem trước rồi xác nhận nhập. Nhóm trùng tên được gộp, phiên trùng tên được đánh số. Chỉ áp dụng cài đặt khi đánh dấu tùy chọn. Không tự kết nối sau khi nhập.
- JSON không chứa kho, liên kết tài khoản, khóa riêng, đường dẫn khóa, macro hay danh sách máy chủ tin cậy. Chọn lại tài khoản và đường dẫn khóa nếu cần. Chỉ nhập cấu hình từ nguồn tin cậy và kiểm tra đích kết nối trước khi nhập mật khẩu.

Bản Windows x64 có sẵn Node.js cho tiến trình shell và SSH, dùng Electron, xterm.js, node-pty, ssh2, noVNC, serialport và basic-ftp. Đây là bản thử nghiệm, chưa ký số.

## Sử dụng

Mở `dist\XtermSession\XtermSession.exe`. Khi sao chép ứng dụng, giữ nguyên cả thư mục XtermSession. Dữ liệu được lưu riêng theo tài khoản Windows trong thư mục userData của Electron (thường là `%APPDATA%\xterm-session`).

- Mặc định mở Windows PowerShell. Chọn CMD, WSL hoặc Git Bash bên trái. WSL cần bản Linux đã cài. Git Bash cần nằm tại `C:\Program Files\Git\bin\bash.exe`.
- Nhấn Ctrl+Shift+T để thêm tab. Các nút bố cục bên phải hiển thị một, hai hoặc bốn tab. Khi thiếu tab, ứng dụng mở thêm shell mặc định. Chọn tab để đưa vào vùng hiển thị. Cửa sổ mới mở phiên mới.
- Chọn **Phiên mới → SSH**, nhập thông tin và lưu. Bấm tên phiên để kết nối. Bỏ trống đường dẫn khóa để dùng mật khẩu. Máy trung gian dùng mật khẩu riêng. Xác minh dấu vân tay khi kết nối lần đầu. Nếu khóa thay đổi, ứng dụng chặn kết nối. Chỉ cập nhật mục tương ứng trong hosts.json sau khi xác minh lại với quản trị viên.
- Trong SSH tunnels, nhập mỗi dòng theo mẫu `8080 localhost 80`. Cổng 8080 chỉ lắng nghe tại 127.0.0.1 trên máy Windows và chuyển qua SSH tới cổng 80 trên máy chủ nhìn từ máy SSH. Tunnel kết thúc cùng phiên.
- SFTP tự mở khi máy chủ hỗ trợ. Nhập đường dẫn rồi nhấn Enter hoặc bấm thư mục. Bấm tên file để sửa UTF-8 tối đa 1 MiB. Trình sửa ghi đè trực tiếp, có thể chuẩn hóa xuống dòng. Hãy giữ bản sao trước khi sửa. Dùng các nút tải lên và tải xuống để truyền file.
- **Gửi lệnh** chạy cùng một dòng trên các phiên được đánh dấu. Kiểm tra đúng đích và dấu nhắc trước khi chạy.
- **Macro** ghi dữ liệu nhập ở tab hiện tại. Dừng ghi và kiểm tra trước khi lưu. Phát lại gửi toàn bộ chuỗi ngay lập tức, không chờ phản hồi. Macro và cấu hình phiên lưu dạng rõ trong localStorage, không nhập bí mật khi ghi. Ứng dụng không lưu mật khẩu SSH vào hồ sơ.
- **Cài đặt** cho phép đổi shell mặc định, cỡ chữ và thông điệp mở terminal.

## Phát triển

Dùng Node.js 24 trên Windows x64, .NET Framework với csc.exe và Git for Windows. Chạy `npm ci`, sau đó `npm start`. Chạy `npm run build` sau khi đóng ứng dụng để tạo thư mục dist/XtermSession. Nếu Electron chưa được tải, chạy `node node_modules/electron/install.js` trước.

- `npm test` kiểm tra kho, cấu hình, SSH, SFTP độc lập, Telnet, FTP và Serial mô phỏng. Hai thử nghiệm FTPS cần OpenSSL của Git for Windows để tạo chứng chỉ cục bộ tạm thời.
- `npm run rdp` kiểm tra nhúng Microsoft RDP Client Control và gói bắt tay đầu tiên trên localhost. Chưa kiểm thử đăng nhập vào máy Windows từ xa.
- `npm run smoke -- --built-app` chạy giao diện từ thư mục đã đóng gói với dữ liệu tạm. Kiểm thử VNC dùng máy chủ RFB mô phỏng không yêu cầu mật khẩu.

## Phạm vi tiếp theo

1. Kiểm thử trên máy chủ thật với jump host, khóa riêng, truyền file lớn, VNC, RDP và tunnel.
2. Bổ sung chính sách quản trị, cấu hình thương hiệu, ký số và cập nhật trước khi triển khai doanh nghiệp.
3. Phát triển thêm S3, Mosh, Rlogin, XDMCP, X11 và các dịch vụ mạng. Hiện công cụ Unix phụ thuộc môi trường Git Bash hoặc WSL của người dùng.

Ứng dụng không đi kèm giấy phép, hỗ trợ hay cập nhật của Mobatek.
