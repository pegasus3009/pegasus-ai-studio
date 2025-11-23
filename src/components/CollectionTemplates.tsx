import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { Sparkles, Loader2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  base_prompt_structure: string;
  settings: any;
  preview_image_url: string | null;
}

interface CollectionTemplatesProps {
  onSelectTemplate: (template: Template) => void;
}

export function CollectionTemplates({ onSelectTemplate }: CollectionTemplatesProps) {
  const { language } = useLanguage();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("collection_templates")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (error) throw error;

      setTemplates(data || []);
    } catch (error: any) {
      console.error("Error loading templates:", error);
      toast.error(language === "vi" ? "Không thể tải templates" : "Failed to load templates");
    } finally {
      setIsLoading(false);
    }
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      portrait: "bg-purple-500/10 text-purple-500 border-purple-500/20",
      product: "bg-blue-500/10 text-blue-500 border-blue-500/20",
      social: "bg-pink-500/10 text-pink-500 border-pink-500/20",
      brand: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    };
    return colors[category] || "bg-gray-500/10 text-gray-500 border-gray-500/20";
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-48">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="w-5 h-5" />
          {language === "vi" ? "Templates Có Sẵn" : "Ready-Made Templates"}
        </CardTitle>
        <CardDescription>
          {language === "vi"
            ? "Chọn template để bắt đầu nhanh với cấu trúc prompt đã tối ưu"
            : "Choose a template to start quickly with optimized prompt structure"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((template) => (
              <Card
                key={template.id}
                className="cursor-pointer hover:shadow-lg transition-all hover:border-primary"
                onClick={() => onSelectTemplate(template)}
              >
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-1">{template.name}</h3>
                      <Badge variant="outline" className={getCategoryColor(template.category)}>
                        {template.category}
                      </Badge>
                    </div>
                  </div>
                  
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {template.description}
                  </p>

                  <div className="pt-2">
                    <Button size="sm" className="w-full" onClick={() => onSelectTemplate(template)}>
                      <Sparkles className="w-3 h-3 mr-1" />
                      {language === "vi" ? "Sử dụng Template" : "Use Template"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
