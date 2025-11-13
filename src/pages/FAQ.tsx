import { useLanguage } from "@/contexts/LanguageContext";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const FAQ = () => {
  const { language } = useLanguage();

  const faqData = {
    vi: {
      title: "Câu Hỏi Thường Gặp",
      subtitle: "Tìm câu trả lời cho các câu hỏi phổ biến về dịch vụ của chúng tôi",
      categories: [
        {
          title: "Về Dịch Vụ",
          questions: [
            {
              q: "Pegasus AI là gì?",
              a: "Pegasus AI là nền tảng xử lý ảnh thông minh sử dụng AI để giúp bạn chỉnh sửa, nâng cao chất lượng và áp dụng các phong cách nghệ thuật cho ảnh của mình một cách dễ dàng và nhanh chóng."
            },
            {
              q: "Dịch vụ hoạt động như thế nào?",
              a: "Chỉ cần tải ảnh lên, chọn phong cách hoặc hiệu ứng bạn muốn, và hệ thống AI của chúng tôi sẽ tự động xử lý và trả về kết quả trong vài giây. Bạn có thể tải xuống ảnh đã xử lý hoặc tiếp tục chỉnh sửa."
            },
            {
              q: "Các tính năng chính là gì?",
              a: "Chúng tôi cung cấp xử lý ảnh AI, thư viện phong cách sáng tạo, khôi phục ảnh cũ, theo dõi xu hướng, và nhiều công cụ chỉnh sửa khác. Tất cả được tối ưu hóa bằng công nghệ AI tiên tiến."
            },
            {
              q: "Tôi có cần kiến thức kỹ thuật không?",
              a: "Không cần! Giao diện của chúng tôi được thiết kế đơn giản và trực quan. Bất kỳ ai cũng có thể sử dụng mà không cần kiến thức chỉnh sửa ảnh chuyên nghiệp."
            }
          ]
        },
        {
          title: "Chính Sách & Bảo Mật",
          questions: [
            {
              q: "Ảnh của tôi có được bảo mật không?",
              a: "Có! Chúng tôi cam kết bảo vệ quyền riêng tư của bạn. Ảnh của bạn được mã hóa và lưu trữ an toàn. Chúng tôi không chia sẻ ảnh của bạn với bên thứ ba mà không có sự đồng ý của bạn."
            },
            {
              q: "Ai sở hữu quyền đối với ảnh đã xử lý?",
              a: "Bạn giữ toàn quyền sở hữu đối với ảnh gốc và ảnh đã xử lý. Chúng tôi chỉ sử dụng ảnh để cung cấp dịch vụ cho bạn."
            },
            {
              q: "Tôi có trách nhiệm gì khi sử dụng dịch vụ?",
              a: "Bạn phải đảm bảo có quyền sử dụng ảnh bạn tải lên. Nếu ảnh chứa hình ảnh của người khác, bạn cần có sự cho phép của họ. Bạn phải sử dụng ảnh đã xử lý cho mục đích hợp pháp và tuân thủ Điều Khoản Dịch Vụ của chúng tôi."
            },
            {
              q: "Dữ liệu của tôi được lưu trữ bao lâu?",
              a: "Ảnh được lưu trữ trong tài khoản của bạn cho đến khi bạn quyết định xóa. Bạn có thể xóa ảnh bất kỳ lúc nào từ lịch sử xử lý của mình."
            }
          ]
        },
        {
          title: "Xử Lý Ảnh",
          questions: [
            {
              q: "Định dạng ảnh nào được hỗ trợ?",
              a: "Chúng tôi hỗ trợ các định dạng phổ biến như JPG, JPEG, PNG, và WEBP. Kích thước file tối đa là 10MB."
            },
            {
              q: "Chất lượng ảnh sau xử lý như thế nào?",
              a: "Chúng tôi duy trì chất lượng ảnh cao nhất có thể. Ảnh đầu ra có độ phân giải tương đương hoặc cao hơn ảnh gốc, tùy thuộc vào loại xử lý."
            },
            {
              q: "Mất bao lâu để xử lý một ảnh?",
              a: "Thời gian xử lý thường từ 5-30 giây tùy thuộc vào độ phức tạp của hiệu ứng và kích thước ảnh. Các hiệu ứng đơn giản sẽ nhanh hơn."
            },
            {
              q: "Tôi có thể xử lý bao nhiêu ảnh cùng lúc?",
              a: "Bạn có thể xử lý từng ảnh một. Số lượng ảnh bạn có thể xử lý phụ thuộc vào hạn ngạch hàng ngày và số credit trong tài khoản của bạn."
            },
            {
              q: "Tôi có thể hoàn tác hoặc chỉnh sửa lại không?",
              a: "Bạn có thể tải lại ảnh gốc và thử các phong cách khác. Tất cả ảnh đã xử lý được lưu trong lịch sử để bạn có thể xem lại và tải xuống."
            }
          ]
        },
        {
          title: "Tài Khoản & Credit",
          questions: [
            {
              q: "Làm thế nào để đăng ký tài khoản?",
              a: "Nhấp vào nút 'Đăng Nhập' ở góc trên cùng, chọn 'Đăng Ký', điền email và mật khẩu. Bạn cần chấp nhận Điều Khoản Dịch Vụ và Chính Sách Bảo Mật trước khi đăng ký."
            },
            {
              q: "Credit là gì và hoạt động như thế nào?",
              a: "Credit là đơn vị để sử dụng dịch vụ. Mỗi lần xử lý ảnh sẽ tiêu tốn một số credit. Bạn có thể nhận credit miễn phí hàng ngày hoặc mua thêm credit khi cần."
            },
            {
              q: "Hạn ngạch hàng ngày là gì?",
              a: "Mỗi tài khoản có hạn ngạch xử lý ảnh miễn phí mỗi ngày. Sau khi hết hạn ngạch, bạn cần mua credit để tiếp tục sử dụng. Hạn ngạch sẽ được làm mới vào 00:00 hàng ngày."
            },
            {
              q: "Làm thế nào để nhận thêm credit?",
              a: "Bạn có thể nhận credit miễn phí hàng ngày, giới thiệu bạn bè, hoặc mua gói credit. Khi bạn giới thiệu thành công, cả bạn và người được giới thiệu đều nhận thưởng."
            },
            {
              q: "Credit có hết hạn không?",
              a: "Credit miễn phí hàng ngày không tích lũy. Credit đã mua sẽ không hết hạn và có thể sử dụng bất kỳ lúc nào."
            },
            {
              q: "Tôi có thể xem lịch sử sử dụng không?",
              a: "Có! Truy cập trang 'Lịch Sử' để xem tất cả ảnh đã xử lý, và trang 'Credit' để xem chi tiết giao dịch credit của bạn."
            }
          ]
        }
      ],
      contact: {
        title: "Vẫn còn câu hỏi?",
        description: "Nếu bạn không tìm thấy câu trả lời, vui lòng liên hệ với chúng tôi.",
        button: "Liên Hệ Hỗ Trợ"
      }
    },
    en: {
      title: "Frequently Asked Questions",
      subtitle: "Find answers to common questions about our service",
      categories: [
        {
          title: "About the Service",
          questions: [
            {
              q: "What is Pegasus AI?",
              a: "Pegasus AI is an intelligent image processing platform that uses AI to help you edit, enhance quality, and apply artistic styles to your photos easily and quickly."
            },
            {
              q: "How does the service work?",
              a: "Simply upload your image, choose the style or effect you want, and our AI system will automatically process and return the result in seconds. You can download the processed image or continue editing."
            },
            {
              q: "What are the main features?",
              a: "We offer AI image processing, creative style library, photo restoration, trend tracking, and many other editing tools. All optimized with advanced AI technology."
            },
            {
              q: "Do I need technical knowledge?",
              a: "No! Our interface is designed to be simple and intuitive. Anyone can use it without professional photo editing knowledge."
            }
          ]
        },
        {
          title: "Policies & Privacy",
          questions: [
            {
              q: "Are my images secure?",
              a: "Yes! We are committed to protecting your privacy. Your images are encrypted and stored securely. We do not share your images with third parties without your consent."
            },
            {
              q: "Who owns the rights to processed images?",
              a: "You retain full ownership of both original and processed images. We only use images to provide services to you."
            },
            {
              q: "What are my responsibilities when using the service?",
              a: "You must ensure you have the right to use the images you upload. If images contain other people, you need their permission. You must use processed images for legal purposes and comply with our Terms of Service."
            },
            {
              q: "How long is my data stored?",
              a: "Images are stored in your account until you decide to delete them. You can delete images at any time from your processing history."
            }
          ]
        },
        {
          title: "Image Processing",
          questions: [
            {
              q: "What image formats are supported?",
              a: "We support popular formats like JPG, JPEG, PNG, and WEBP. Maximum file size is 10MB."
            },
            {
              q: "What is the quality of processed images?",
              a: "We maintain the highest possible image quality. Output images have resolution equal to or higher than the original, depending on the processing type."
            },
            {
              q: "How long does it take to process an image?",
              a: "Processing time is typically 5-30 seconds depending on effect complexity and image size. Simple effects will be faster."
            },
            {
              q: "How many images can I process at once?",
              a: "You can process one image at a time. The number of images you can process depends on your daily quota and account credits."
            },
            {
              q: "Can I undo or re-edit?",
              a: "You can re-upload the original image and try different styles. All processed images are saved in your history for review and download."
            }
          ]
        },
        {
          title: "Account & Credits",
          questions: [
            {
              q: "How do I register an account?",
              a: "Click the 'Login' button at the top, select 'Sign Up', fill in your email and password. You need to accept the Terms of Service and Privacy Policy before registering."
            },
            {
              q: "What are credits and how do they work?",
              a: "Credits are units for using the service. Each image processing consumes some credits. You can receive free daily credits or purchase additional credits when needed."
            },
            {
              q: "What is the daily quota?",
              a: "Each account has a free daily image processing quota. After the quota runs out, you need to purchase credits to continue. The quota resets at 00:00 daily."
            },
            {
              q: "How can I get more credits?",
              a: "You can receive free daily credits, refer friends, or purchase credit packages. When you successfully refer someone, both you and the referred person receive rewards."
            },
            {
              q: "Do credits expire?",
              a: "Free daily credits do not accumulate. Purchased credits never expire and can be used anytime."
            },
            {
              q: "Can I view my usage history?",
              a: "Yes! Visit the 'History' page to see all processed images, and the 'Credits' page to see detailed credit transaction history."
            }
          ]
        }
      ],
      contact: {
        title: "Still have questions?",
        description: "If you didn't find your answer, please contact us.",
        button: "Contact Support"
      }
    }
  };

  const content = faqData[language];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="flex-grow container mx-auto px-4 py-8 mt-16">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold mb-4 text-foreground">{content.title}</h1>
            <p className="text-lg text-muted-foreground">{content.subtitle}</p>
          </div>

          <div className="space-y-8">
            {content.categories.map((category, categoryIndex) => (
              <div key={categoryIndex} className="space-y-4">
                <h2 className="text-2xl font-semibold text-foreground border-b pb-2">
                  {category.title}
                </h2>
                <Accordion type="single" collapsible className="space-y-2">
                  {category.questions.map((item, questionIndex) => (
                    <AccordionItem
                      key={questionIndex}
                      value={`${categoryIndex}-${questionIndex}`}
                      className="border rounded-lg px-4 bg-card"
                    >
                      <AccordionTrigger className="text-left hover:no-underline">
                        <span className="font-medium text-foreground">{item.q}</span>
                      </AccordionTrigger>
                      <AccordionContent className="text-muted-foreground pt-2">
                        {item.a}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            ))}
          </div>

          <div className="mt-16 text-center p-8 bg-card rounded-lg border">
            <h2 className="text-2xl font-semibold mb-2 text-foreground">
              {content.contact.title}
            </h2>
            <p className="text-muted-foreground mb-6">{content.contact.description}</p>
            <a
              href="/contact"
              className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              {content.contact.button}
            </a>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default FAQ;
