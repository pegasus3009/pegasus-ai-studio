import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Save, FolderOpen, Trash2, User, FileText, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";

interface MangaCharacter {
  id: string;
  name: string;
  physicalTraits: string;
  outfit: string;
  personality: string;
}

interface SavedScript {
  id: string;
  name: string;
  description: string | null;
  story_prompt: string | null;
  panels_data: any;
  art_style: string | null;
  color_mode: string | null;
  created_at: string;
}

interface SavedCharacter {
  id: string;
  name: string;
  description: string | null;
  reference_image_url: string | null;
  traits: any;
  created_at: string;
}

interface MangaSaveLoadDialogProps {
  currentStoryPrompt: string;
  currentCharacters: MangaCharacter[];
  currentPanels: any[];
  artStyle: string;
  colorMode: string;
  onLoadScript: (script: SavedScript) => void;
  onLoadCharacter: (character: MangaCharacter) => void;
  onLoadCharacters: (characters: MangaCharacter[]) => void;
}

export const MangaSaveLoadDialog = ({
  currentStoryPrompt,
  currentCharacters,
  currentPanels,
  artStyle,
  colorMode,
  onLoadScript,
  onLoadCharacter,
  onLoadCharacters,
}: MangaSaveLoadDialogProps) => {
  const { language } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"scripts" | "characters">("scripts");
  const [savedScripts, setSavedScripts] = useState<SavedScript[]>([]);
  const [savedCharacters, setSavedCharacters] = useState<SavedCharacter[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Script save form
  const [scriptName, setScriptName] = useState("");
  const [scriptDescription, setScriptDescription] = useState("");

  // Character save form
  const [charName, setCharName] = useState("");
  const [charDescription, setCharDescription] = useState("");

  const fetchSavedData = async () => {
    setIsLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      // Fetch scripts
      const { data: scripts, error: scriptsError } = await supabase
        .from("saved_manga_scripts")
        .select("*")
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false });

      if (scriptsError) throw scriptsError;
      setSavedScripts(scripts || []);

      // Fetch characters
      const { data: characters, error: charsError } = await supabase
        .from("saved_manga_characters")
        .select("*")
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false });

      if (charsError) throw charsError;
      setSavedCharacters(characters || []);
    } catch (error) {
      console.error("Error fetching saved data:", error);
      toast.error(language === "vi" ? "Lỗi tải dữ liệu" : "Error loading data");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchSavedData();
    }
  }, [isOpen]);

  const handleSaveScript = async () => {
    if (!scriptName.trim()) {
      toast.error(language === "vi" ? "Vui lòng nhập tên kịch bản" : "Please enter script name");
      return;
    }

    setIsSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const { error } = await supabase.from("saved_manga_scripts").insert({
        user_id: session.user.id,
        name: scriptName.trim(),
        description: scriptDescription.trim() || null,
        story_prompt: currentStoryPrompt || null,
        panels_data: currentPanels,
        art_style: artStyle,
        color_mode: colorMode,
      });

      if (error) throw error;

      toast.success(language === "vi" ? "Đã lưu kịch bản!" : "Script saved!");
      setScriptName("");
      setScriptDescription("");
      fetchSavedData();
    } catch (error) {
      console.error("Error saving script:", error);
      toast.error(language === "vi" ? "Lỗi lưu kịch bản" : "Error saving script");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveCharacters = async () => {
    if (!charName.trim()) {
      toast.error(language === "vi" ? "Vui lòng nhập tên bộ nhân vật" : "Please enter character set name");
      return;
    }

    if (currentCharacters.length === 0) {
      toast.error(language === "vi" ? "Không có nhân vật nào để lưu" : "No characters to save");
      return;
    }

    setIsSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const { error } = await supabase.from("saved_manga_characters").insert({
        user_id: session.user.id,
        name: charName.trim(),
        description: charDescription.trim() || null,
        traits: currentCharacters as any,
      } as any);

      if (error) throw error;

      toast.success(language === "vi" ? "Đã lưu nhân vật!" : "Characters saved!");
      setCharName("");
      setCharDescription("");
      fetchSavedData();
    } catch (error) {
      console.error("Error saving characters:", error);
      toast.error(language === "vi" ? "Lỗi lưu nhân vật" : "Error saving characters");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteScript = async (id: string) => {
    try {
      const { error } = await supabase.from("saved_manga_scripts").delete().eq("id", id);
      if (error) throw error;
      toast.success(language === "vi" ? "Đã xóa kịch bản" : "Script deleted");
      fetchSavedData();
    } catch (error) {
      console.error("Error deleting script:", error);
      toast.error(language === "vi" ? "Lỗi xóa kịch bản" : "Error deleting script");
    }
  };

  const handleDeleteCharacter = async (id: string) => {
    try {
      const { error } = await supabase.from("saved_manga_characters").delete().eq("id", id);
      if (error) throw error;
      toast.success(language === "vi" ? "Đã xóa nhân vật" : "Character deleted");
      fetchSavedData();
    } catch (error) {
      console.error("Error deleting character:", error);
      toast.error(language === "vi" ? "Lỗi xóa nhân vật" : "Error deleting character");
    }
  };

  const handleLoadScript = (script: SavedScript) => {
    onLoadScript(script);
    setIsOpen(false);
    toast.success(language === "vi" ? "Đã tải kịch bản!" : "Script loaded!");
  };

  const handleLoadCharacters = (saved: SavedCharacter) => {
    if (saved.traits && Array.isArray(saved.traits)) {
      onLoadCharacters(saved.traits as MangaCharacter[]);
      setIsOpen(false);
      toast.success(language === "vi" ? "Đã tải nhân vật!" : "Characters loaded!");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <FolderOpen className="w-4 h-4 mr-2" />
          {language === "vi" ? "Lưu/Tải" : "Save/Load"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {language === "vi" ? "Lưu & Tải Kịch bản / Nhân vật" : "Save & Load Scripts / Characters"}
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "scripts" | "characters")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="scripts" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              {language === "vi" ? "Kịch bản" : "Scripts"}
            </TabsTrigger>
            <TabsTrigger value="characters" className="flex items-center gap-2">
              <User className="w-4 h-4" />
              {language === "vi" ? "Nhân vật" : "Characters"}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="scripts" className="space-y-4 mt-4">
            {/* Save new script */}
            <Card className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Save className="w-4 h-4" />
                {language === "vi" ? "Lưu kịch bản hiện tại" : "Save Current Script"}
              </h3>
              <div className="space-y-3">
                <div>
                  <Label>{language === "vi" ? "Tên kịch bản" : "Script Name"}</Label>
                  <Input
                    value={scriptName}
                    onChange={(e) => setScriptName(e.target.value)}
                    placeholder={language === "vi" ? "VD: Cuộc phiêu lưu tập 1" : "e.g., Adventure Episode 1"}
                  />
                </div>
                <div>
                  <Label>{language === "vi" ? "Mô tả (tùy chọn)" : "Description (optional)"}</Label>
                  <Textarea
                    value={scriptDescription}
                    onChange={(e) => setScriptDescription(e.target.value)}
                    placeholder={language === "vi" ? "Mô tả ngắn về kịch bản..." : "Brief description of the script..."}
                    rows={2}
                  />
                </div>
                <Button onClick={handleSaveScript} disabled={isSaving} className="w-full">
                  {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  {language === "vi" ? "Lưu kịch bản" : "Save Script"}
                </Button>
              </div>
            </Card>

            {/* Saved scripts list */}
            <div>
              <h3 className="font-semibold mb-3">
                {language === "vi" ? "Kịch bản đã lưu" : "Saved Scripts"}
              </h3>
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : savedScripts.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">
                  {language === "vi" ? "Chưa có kịch bản nào được lưu" : "No saved scripts yet"}
                </p>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {savedScripts.map((script) => (
                    <Card key={script.id} className="p-3 flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{script.name}</p>
                        {script.description && (
                          <p className="text-sm text-muted-foreground truncate">{script.description}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {new Date(script.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex gap-2 ml-2">
                        <Button size="sm" variant="outline" onClick={() => handleLoadScript(script)}>
                          <FolderOpen className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleDeleteScript(script.id)}>
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="characters" className="space-y-4 mt-4">
            {/* Save characters */}
            <Card className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Save className="w-4 h-4" />
                {language === "vi" ? "Lưu bộ nhân vật hiện tại" : "Save Current Characters"}
              </h3>
              {currentCharacters.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  {language === "vi" 
                    ? "Chưa có nhân vật nào. Thêm nhân vật trước khi lưu." 
                    : "No characters yet. Add characters before saving."}
                </p>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    {language === "vi" 
                      ? `${currentCharacters.length} nhân vật sẽ được lưu` 
                      : `${currentCharacters.length} characters will be saved`}
                  </p>
                  <div>
                    <Label>{language === "vi" ? "Tên bộ nhân vật" : "Character Set Name"}</Label>
                    <Input
                      value={charName}
                      onChange={(e) => setCharName(e.target.value)}
                      placeholder={language === "vi" ? "VD: Nhóm anh hùng chính" : "e.g., Main Hero Team"}
                    />
                  </div>
                  <div>
                    <Label>{language === "vi" ? "Mô tả (tùy chọn)" : "Description (optional)"}</Label>
                    <Textarea
                      value={charDescription}
                      onChange={(e) => setCharDescription(e.target.value)}
                      placeholder={language === "vi" ? "Mô tả ngắn về bộ nhân vật..." : "Brief description of the character set..."}
                      rows={2}
                    />
                  </div>
                  <Button onClick={handleSaveCharacters} disabled={isSaving} className="w-full">
                    {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                    {language === "vi" ? "Lưu nhân vật" : "Save Characters"}
                  </Button>
                </div>
              )}
            </Card>

            {/* Saved characters list */}
            <div>
              <h3 className="font-semibold mb-3">
                {language === "vi" ? "Nhân vật đã lưu" : "Saved Characters"}
              </h3>
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : savedCharacters.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">
                  {language === "vi" ? "Chưa có nhân vật nào được lưu" : "No saved characters yet"}
                </p>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {savedCharacters.map((char) => (
                    <Card key={char.id} className="p-3 flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{char.name}</p>
                        {char.description && (
                          <p className="text-sm text-muted-foreground truncate">{char.description}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {Array.isArray(char.traits) ? `${char.traits.length} ` : ""}
                          {language === "vi" ? "nhân vật" : "characters"} • {new Date(char.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex gap-2 ml-2">
                        <Button size="sm" variant="outline" onClick={() => handleLoadCharacters(char)}>
                          <FolderOpen className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleDeleteCharacter(char.id)}>
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
