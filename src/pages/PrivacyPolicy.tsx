import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const PrivacyPolicy = () => {
  const { language } = useLanguage();

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageBreadcrumb />
      <div className="container mx-auto px-4 pt-24 pb-12 max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl font-bold">
              {language === 'vi' ? 'Chính Sách Bảo Mật' : 'Privacy Policy'}
            </CardTitle>
          </CardHeader>
          <CardContent className="prose prose-sm dark:prose-invert max-w-none space-y-6">
            {language === 'vi' ? (
              <>
                <section>
                  <h2 className="text-xl font-semibold mb-3">1. Thu Thập Thông Tin</h2>
                  <p className="text-muted-foreground">
                    Chúng tôi thu thập thông tin cá nhân mà bạn cung cấp khi đăng ký tài khoản, 
                    bao gồm tên, email và thông tin thanh toán. Chúng tôi cũng thu thập hình ảnh 
                    mà bạn tải lên để xử lý.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">2. Sử Dụng Thông Tin</h2>
                  <p className="text-muted-foreground">
                    Thông tin của bạn được sử dụng để cung cấp dịch vụ, xử lý hình ảnh, 
                    quản lý tài khoản và cải thiện trải nghiệm người dùng.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">3. Trách Nhiệm Người Dùng</h2>
                  <p className="text-muted-foreground font-semibold text-foreground mb-2">
                    Bạn hoàn toàn chịu trách nhiệm về:
                  </p>
                  <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                    <li>Tất cả hình ảnh bạn tải lên hệ thống</li>
                    <li>Việc sử dụng hình ảnh đã xử lý cho mục đích cá nhân và hợp pháp</li>
                    <li>
                      <strong className="text-foreground">Nếu sử dụng hình ảnh của người khác, bạn phải có sự cho phép của họ trước khi tải lên và xử lý</strong>
                    </li>
                    <li>Tuân thủ các quy định pháp luật về quyền riêng tư và bản quyền hình ảnh</li>
                  </ul>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">4. Bảo Mật Dữ Liệu</h2>
                  <p className="text-muted-foreground">
                    Chúng tôi sử dụng các biện pháp bảo mật để bảo vệ thông tin của bạn. 
                    Tuy nhiên, không có phương thức truyền tải qua Internet nào là an toàn 100%.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">5. Lưu Trữ Hình Ảnh</h2>
                  <p className="text-muted-foreground">
                    Hình ảnh của bạn được lưu trữ an toàn và chỉ được sử dụng cho mục đích xử lý. 
                    Chúng tôi không chia sẻ hình ảnh của bạn với bên thứ ba mà không có sự đồng ý của bạn. 
                    Ảnh bạn tải lên và ảnh kết quả trong lịch sử được <strong>tự động xoá sau 30 ngày</strong>; 
                    hãy tải về những ảnh bạn muốn giữ.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">5a. Pi Network & Nội Dung AI</h2>
                  <p className="text-muted-foreground">
                    Khi đăng nhập bằng Pi, chúng tôi chỉ nhận mã định danh (uid) và tên người dùng Pi để tạo tài khoản; 
                    không bao giờ yêu cầu hay lưu passphrase ví. Thanh toán Pi được xử lý qua Pi SDK và xác minh với 
                    máy chủ Pi Network; chúng tôi lưu mã giao dịch để cộng credit và hỗ trợ khi cần. Credit chỉ dùng 
                    trong ứng dụng, không quy đổi ra Pi. Ảnh do AI tạo hoặc chỉnh sửa là sản phẩm của AI; không được 
                    dùng để mạo danh người khác hay tạo nội dung nhạy cảm.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">6. Quyền Của Bạn</h2>
                  <p className="text-muted-foreground">
                    Bạn có quyền truy cập, sửa đổi hoặc xóa thông tin cá nhân của mình bất kỳ lúc nào 
                    thông qua trang cá nhân.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">7. Liên Hệ</h2>
                  <p className="text-muted-foreground">
                    Nếu bạn có câu hỏi về chính sách bảo mật này, vui lòng liên hệ với chúng tôi 
                    qua email hoặc trang liên hệ.
                  </p>
                </section>
              </>
            ) : (
              <>
                <section>
                  <h2 className="text-xl font-semibold mb-3">1. Information Collection</h2>
                  <p className="text-muted-foreground">
                    We collect personal information you provide when registering an account, 
                    including name, email, and payment information. We also collect images 
                    you upload for processing.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">2. Use of Information</h2>
                  <p className="text-muted-foreground">
                    Your information is used to provide services, process images, 
                    manage accounts, and improve user experience.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">3. User Responsibilities</h2>
                  <p className="text-muted-foreground font-semibold text-foreground mb-2">
                    You are fully responsible for:
                  </p>
                  <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                    <li>All images you upload to the system</li>
                    <li>Using processed images for personal and legal purposes only</li>
                    <li>
                      <strong className="text-foreground">If using images of other people, you must have their permission before uploading and processing</strong>
                    </li>
                    <li>Complying with laws regarding privacy and image copyrights</li>
                  </ul>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">4. Data Security</h2>
                  <p className="text-muted-foreground">
                    We use security measures to protect your information. 
                    However, no method of transmission over the Internet is 100% secure.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">5. Image Storage</h2>
                  <p className="text-muted-foreground">
                    Your images are stored securely and only used for processing purposes. 
                    We do not share your images with third parties without your consent. 
                    Uploaded images and results in your history are <strong>automatically deleted after 30 days</strong>; 
                    please download any images you want to keep.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">5a. Pi Network & AI Content</h2>
                  <p className="text-muted-foreground">
                    When you sign in with Pi, we only receive your Pi user ID (uid) and username to create your account; 
                    we never ask for or store your wallet passphrase. Pi payments are processed through the Pi SDK and 
                    verified with Pi Network servers; we keep the payment ID to add credits and provide support. Credits 
                    are for in-app use only and cannot be converted to Pi. Images created or edited by AI are AI output 
                    and must not be used to impersonate others or create sensitive content.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">6. Your Rights</h2>
                  <p className="text-muted-foreground">
                    You have the right to access, modify, or delete your personal information 
                    at any time through your profile page.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">7. Contact</h2>
                  <p className="text-muted-foreground">
                    If you have questions about this privacy policy, please contact us 
                    via email or contact page.
                  </p>
                </section>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
