import { AdminLayout } from "@/components/AdminLayout";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { TranslationScanner } from "@/components/TranslationScanner";

const AdminTranslationScanner = () => {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <PageBreadcrumb />
        
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Translation Scanner</h1>
          <p className="text-muted-foreground">
            Tự động scan và chuẩn hóa hardcoded strings trong codebase
          </p>
        </div>

        <TranslationScanner />
      </div>
    </AdminLayout>
  );
};

export default AdminTranslationScanner;
