import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const TermsOfService = () => {
  const { language } = useLanguage();

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageBreadcrumb />
      <div className="container mx-auto px-4 pt-10 pb-12 max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl font-bold">
              {language === 'vi' ? 'Điều Khoản Dịch Vụ' : 'Terms of Service'}
            </CardTitle>
          </CardHeader>
          <CardContent className="prose prose-sm dark:prose-invert max-w-none space-y-6">
            {language === 'vi' ? (
              <>
                <section>
                  <h2 className="text-xl font-semibold mb-3">1. Chấp Nhận Điều Khoản</h2>
                  <p className="text-muted-foreground">
                    Bằng việc sử dụng dịch vụ của chúng tôi, bạn đồng ý tuân thủ các điều khoản này. 
                    Nếu bạn không đồng ý, vui lòng không sử dụng dịch vụ.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">2. Trách Nhiệm Người Dùng</h2>
                  <p className="text-muted-foreground font-semibold text-foreground mb-2">
                    Khi sử dụng dịch vụ, bạn cam kết:
                  </p>
                  <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                    <li>
                      <strong className="text-foreground">Chịu trách nhiệm hoàn toàn về tất cả hình ảnh bạn tải lên</strong>
                    </li>
                    <li>
                      <strong className="text-foreground">Chỉ sử dụng hình ảnh đã xử lý cho mục đích cá nhân và hợp pháp</strong>
                    </li>
                    <li>
                      <strong className="text-foreground">Có sự cho phép của chủ sở hữu khi sử dụng hình ảnh của người khác</strong>
                    </li>
                    <li>Không tải lên nội dung vi phạm pháp luật, bản quyền hoặc quyền riêng tư</li>
                    <li>Không sử dụng dịch vụ cho mục đích lừa đảo, gây hại hoặc bất hợp pháp</li>
                    <li>Tuân thủ mọi quy định pháp luật liên quan đến bản quyền và quyền sở hữu trí tuệ</li>
                  </ul>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">3. Quyền Sở Hữu Trí Tuệ</h2>
                  <p className="text-muted-foreground">
                    Bạn giữ quyền sở hữu đối với hình ảnh gốc của mình. Hình ảnh đã xử lý thuộc 
                    quyền sở hữu của bạn, nhưng bạn phải chịu trách nhiệm về việc sử dụng chúng 
                    một cách hợp pháp.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">4. Nội Dung Bị Cấm</h2>
                  <p className="text-muted-foreground font-semibold text-foreground mb-2">
                    Nghiêm cấm tải lên các nội dung:
                  </p>
                  <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                    <li>Vi phạm pháp luật hoặc quyền của người khác</li>
                    <li>Khiêu dâm, bạo lực hoặc gây khó chịu</li>
                    <li>Lừa đảo, giả mạo hoặc gây hiểu lầm</li>
                    <li>Vi phạm bản quyền hoặc quyền sở hữu trí tuệ</li>
                  </ul>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">5. Sử Dụng Dịch Vụ</h2>
                  <p className="text-muted-foreground">
                    Chúng tôi cung cấp dịch vụ xử lý hình ảnh. Bạn hiểu rằng kết quả có thể 
                    khác nhau tùy thuộc vào chất lượng hình ảnh đầu vào. Chúng tôi không đảm bảo 
                    kết quả cụ thể nào.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">6. Thanh Toán và Hoàn Tiền</h2>
                  <p className="text-muted-foreground">
                    Tất cả các khoản thanh toán là cuối cùng. Hoàn tiền chỉ được xem xét trong 
                    trường hợp lỗi kỹ thuật nghiêm trọng từ phía chúng tôi.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">7. Chấm Dứt Dịch Vụ</h2>
                  <p className="text-muted-foreground">
                    Chúng tôi có quyền chấm dứt hoặc đình chỉ quyền truy cập của bạn nếu bạn 
                    vi phạm các điều khoản này.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">8. Giới Hạn Trách Nhiệm</h2>
                  <p className="text-muted-foreground">
                    Chúng tôi không chịu trách nhiệm về bất kỳ thiệt hại trực tiếp hoặc gián tiếp 
                    nào phát sinh từ việc sử dụng dịch vụ của chúng tôi.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">9. Thay Đổi Điều Khoản</h2>
                  <p className="text-muted-foreground">
                    Chúng tôi có quyền cập nhật các điều khoản này bất kỳ lúc nào. Việc tiếp tục 
                    sử dụng dịch vụ đồng nghĩa với việc bạn chấp nhận các thay đổi.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">10. Liên Hệ</h2>
                  <p className="text-muted-foreground">
                    Nếu bạn có câu hỏi về các điều khoản này, vui lòng liên hệ với chúng tôi 
                    qua email hoặc trang liên hệ.
                  </p>
                </section>
              </>
            ) : (
              <>
                <section>
                  <h2 className="text-xl font-semibold mb-3">1. Acceptance of Terms</h2>
                  <p className="text-muted-foreground">
                    By using our service, you agree to comply with these terms. 
                    If you do not agree, please do not use the service.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">2. User Responsibilities</h2>
                  <p className="text-muted-foreground font-semibold text-foreground mb-2">
                    When using the service, you commit to:
                  </p>
                  <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                    <li>
                      <strong className="text-foreground">Take full responsibility for all images you upload</strong>
                    </li>
                    <li>
                      <strong className="text-foreground">Only use processed images for personal and legal purposes</strong>
                    </li>
                    <li>
                      <strong className="text-foreground">Have permission from the owner when using images of others</strong>
                    </li>
                    <li>Not upload content that violates laws, copyrights, or privacy</li>
                    <li>Not use the service for fraudulent, harmful, or illegal purposes</li>
                    <li>Comply with all laws related to copyright and intellectual property rights</li>
                  </ul>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">3. Intellectual Property</h2>
                  <p className="text-muted-foreground">
                    You retain ownership of your original images. Processed images belong to you, 
                    but you are responsible for using them legally.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">4. Prohibited Content</h2>
                  <p className="text-muted-foreground font-semibold text-foreground mb-2">
                    It is strictly forbidden to upload content that:
                  </p>
                  <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                    <li>Violates laws or the rights of others</li>
                    <li>Is pornographic, violent, or offensive</li>
                    <li>Is fraudulent, deceptive, or misleading</li>
                    <li>Infringes copyright or intellectual property rights</li>
                  </ul>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">5. Service Usage</h2>
                  <p className="text-muted-foreground">
                    We provide image processing services. You understand that results may 
                    vary depending on input image quality. We do not guarantee specific results.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">6. Payment and Refunds</h2>
                  <p className="text-muted-foreground">
                    All payments are final. Refunds are only considered in cases of 
                    serious technical errors on our part.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">7. Service Termination</h2>
                  <p className="text-muted-foreground">
                    We reserve the right to terminate or suspend your access if you 
                    violate these terms.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">8. Limitation of Liability</h2>
                  <p className="text-muted-foreground">
                    We are not responsible for any direct or indirect damages 
                    arising from the use of our service.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">9. Changes to Terms</h2>
                  <p className="text-muted-foreground">
                    We reserve the right to update these terms at any time. Continued 
                    use of the service constitutes acceptance of changes.
                  </p>
                </section>

                <section>
                  <h2 className="text-xl font-semibold mb-3">10. Contact</h2>
                  <p className="text-muted-foreground">
                    If you have questions about these terms, please contact us 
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

export default TermsOfService;
