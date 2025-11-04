import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Upload, Download, RotateCw, Crop, Sun, Contrast } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function Editor() {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setSelectedImage(event.target?.result as string);
        toast.success("Image uploaded successfully!");
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-7xl">
          {/* Page Header */}
          <div className="mb-8 animate-slide-up">
            <h1 className="text-4xl font-bold mb-2">Photo Editor</h1>
            <p className="text-muted-foreground">Edit your images with powerful AI-assisted tools</p>
          </div>

          <div className="grid lg:grid-cols-[300px_1fr] gap-6">
            {/* Toolbar */}
            <Card className="p-6 h-fit">
              <h2 className="font-semibold mb-4">Tools</h2>
              
              {/* Upload Button */}
              <label className="block mb-4">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <Button className="w-full" variant="outline">
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Image
                </Button>
              </label>

              <div className="space-y-2">
                <Button className="w-full justify-start" variant="ghost" size="sm">
                  <Crop className="w-4 h-4 mr-2" />
                  Crop
                </Button>
                <Button className="w-full justify-start" variant="ghost" size="sm">
                  <RotateCw className="w-4 h-4 mr-2" />
                  Rotate
                </Button>
                <Button className="w-full justify-start" variant="ghost" size="sm">
                  <Sun className="w-4 h-4 mr-2" />
                  Brightness
                </Button>
                <Button className="w-full justify-start" variant="ghost" size="sm">
                  <Contrast className="w-4 h-4 mr-2" />
                  Contrast
                </Button>
              </div>

              <div className="mt-6 pt-6 border-t border-border">
                <Button className="w-full bg-gradient-primary" disabled={!selectedImage}>
                  <Download className="w-4 h-4 mr-2" />
                  Export
                </Button>
              </div>
            </Card>

            {/* Canvas Area */}
            <Card className="p-8 min-h-[600px] flex items-center justify-center bg-gradient-card">
              {selectedImage ? (
                <div className="relative max-w-full max-h-full">
                  <img
                    src={selectedImage}
                    alt="Uploaded"
                    className="max-w-full max-h-[600px] rounded-lg shadow-lg"
                  />
                </div>
              ) : (
                <div className="text-center space-y-4">
                  <Upload className="w-16 h-16 mx-auto text-muted-foreground/50" />
                  <div>
                    <p className="text-lg font-medium text-muted-foreground">No image selected</p>
                    <p className="text-sm text-muted-foreground/70">Upload an image to start editing</p>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
