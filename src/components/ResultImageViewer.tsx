import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "./ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { ImageComparisonSlider } from "./ImageComparisonSlider";
import { SocialShareButtons } from "./SocialShareButtons";

interface ResultImageViewerProps {
  originalImage: string;
  resultImage: string;
  onDownload?: () => void;
  beforeLabel?: string;
  afterLabel?: string;
  prompt?: string;
  showShare?: boolean;
}

export function ResultImageViewer({
  originalImage,
  resultImage,
  onDownload,
  beforeLabel = "Trước",
  afterLabel = "Sau",
  prompt = "",
  showShare = true
}: ResultImageViewerProps) {
  const [activeTab, setActiveTab] = useState("result");

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="result">Result</TabsTrigger>
          <TabsTrigger value="side-by-side">Side-by-Side</TabsTrigger>
          <TabsTrigger value="slider">Slider</TabsTrigger>
        </TabsList>

        <TabsContent value="result" className="mt-4">
          <div className="relative rounded-lg overflow-hidden">
            <img
              src={resultImage}
              alt="Result"
              className="w-full h-auto rounded-lg"
            />
          </div>
        </TabsContent>

        <TabsContent value="side-by-side" className="mt-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-sm font-medium text-center">{beforeLabel}</p>
              <img
                src={originalImage}
                alt={beforeLabel}
                className="w-full h-auto rounded-lg"
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-center">{afterLabel}</p>
              <img
                src={resultImage}
                alt={afterLabel}
                className="w-full h-auto rounded-lg"
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="slider" className="mt-4">
          <ImageComparisonSlider
            beforeImage={originalImage}
            afterImage={resultImage}
            beforeLabel={beforeLabel}
            afterLabel={afterLabel}
          />
        </TabsContent>
      </Tabs>

      <div className="flex flex-wrap justify-center gap-2">
        {onDownload && (
          <Button onClick={onDownload} className="gap-2">
            <Download className="w-4 h-4" />
            Tải xuống
          </Button>
        )}
        {showShare && (
          <SocialShareButtons 
            imageUrl={resultImage} 
            prompt={prompt}
            variant="dropdown"
          />
        )}
      </div>
    </div>
  );
}
