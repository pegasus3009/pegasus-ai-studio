import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAdminCheck } from '@/hooks/useAdminCheck';
import { supabase } from '@/integrations/supabase/client';
import { AdminLayout } from '@/components/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Pencil, Trash2, Trophy, Target, Zap, Calendar, Star } from 'lucide-react';

interface BadgeData {
  id: string;
  name: string;
  name_vi: string;
  description: string;
  description_vi: string;
  icon: string;
  category: string;
  xp_reward: number;
  requirement_type: string;
  requirement_value: number;
  display_order: number;
  is_active: boolean;
}

interface QuestData {
  id: string;
  title: string;
  title_vi: string;
  description: string;
  description_vi: string;
  icon: string;
  xp_reward: number;
  quest_type: string;
  target_count: number;
  is_weekly: boolean;
  is_active: boolean;
  display_order: number;
}

const BADGE_CATEGORIES = [
  { value: 'milestone', label: 'Milestone' },
  { value: 'streak', label: 'Streak' },
  { value: 'content', label: 'Content' },
  { value: 'activity', label: 'Activity' },
  { value: 'level', label: 'Level' },
  { value: 'special', label: 'Special' },
];

const REQUIREMENT_TYPES = [
  { value: 'images_created', label: 'Images Created' },
  { value: 'login_streak', label: 'Login Streak' },
  { value: 'level_reached', label: 'Level Reached' },
  { value: 'trends_used', label: 'Trends Used' },
  { value: 'styles_used', label: 'Styles Used' },
  { value: 'restorations', label: 'Restorations' },
  { value: 'premium_member', label: 'Premium Member' },
];

const QUEST_TYPES = [
  { value: 'login', label: 'Login' },
  { value: 'create_image', label: 'Create Image' },
  { value: 'new_style', label: 'New Style' },
  { value: 'weekly_login', label: 'Weekly Login' },
];

export default function AdminGamification() {
  const { user } = useAuth();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const { language } = useLanguage();
  const { toast } = useToast();

  const [badges, setBadges] = useState<BadgeData[]>([]);
  const [quests, setQuests] = useState<QuestData[]>([]);
  const [loadingBadges, setLoadingBadges] = useState(true);
  const [loadingQuests, setLoadingQuests] = useState(true);
  const [saving, setSaving] = useState(false);

  // Badge form state
  const [badgeDialogOpen, setBadgeDialogOpen] = useState(false);
  const [editingBadge, setEditingBadge] = useState<BadgeData | null>(null);
  const [badgeForm, setBadgeForm] = useState({
    name: '',
    name_vi: '',
    description: '',
    description_vi: '',
    icon: '🏆',
    category: 'milestone',
    xp_reward: 10,
    requirement_type: 'images_created',
    requirement_value: 1,
    display_order: 0,
    is_active: true,
  });

  // Quest form state
  const [questDialogOpen, setQuestDialogOpen] = useState(false);
  const [editingQuest, setEditingQuest] = useState<QuestData | null>(null);
  const [questForm, setQuestForm] = useState({
    title: '',
    title_vi: '',
    description: '',
    description_vi: '',
    icon: '📋',
    xp_reward: 10,
    quest_type: 'login',
    target_count: 1,
    is_weekly: false,
    is_active: true,
    display_order: 0,
  });

  useEffect(() => {
    if (isAdmin) {
      loadBadges();
      loadQuests();
    }
  }, [isAdmin]);

  const loadBadges = async () => {
    try {
      const { data, error } = await supabase
        .from('badges')
        .select('*')
        .order('display_order');
      if (error) throw error;
      setBadges(data || []);
    } catch (error) {
      console.error('Error loading badges:', error);
    } finally {
      setLoadingBadges(false);
    }
  };

  const loadQuests = async () => {
    try {
      const { data, error } = await supabase
        .from('daily_quests')
        .select('*')
        .order('display_order');
      if (error) throw error;
      setQuests(data || []);
    } catch (error) {
      console.error('Error loading quests:', error);
    } finally {
      setLoadingQuests(false);
    }
  };

  const handleSaveBadge = async () => {
    setSaving(true);
    try {
      if (editingBadge) {
        const { error } = await supabase
          .from('badges')
          .update(badgeForm)
          .eq('id', editingBadge.id);
        if (error) throw error;
        toast({ title: 'Badge updated successfully' });
      } else {
        const { error } = await supabase
          .from('badges')
          .insert(badgeForm);
        if (error) throw error;
        toast({ title: 'Badge created successfully' });
      }
      setBadgeDialogOpen(false);
      setEditingBadge(null);
      loadBadges();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBadge = async (id: string) => {
    if (!confirm('Are you sure you want to delete this badge?')) return;
    try {
      const { error } = await supabase.from('badges').delete().eq('id', id);
      if (error) throw error;
      toast({ title: 'Badge deleted' });
      loadBadges();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const handleSaveQuest = async () => {
    setSaving(true);
    try {
      if (editingQuest) {
        const { error } = await supabase
          .from('daily_quests')
          .update(questForm)
          .eq('id', editingQuest.id);
        if (error) throw error;
        toast({ title: 'Quest updated successfully' });
      } else {
        const { error } = await supabase
          .from('daily_quests')
          .insert(questForm);
        if (error) throw error;
        toast({ title: 'Quest created successfully' });
      }
      setQuestDialogOpen(false);
      setEditingQuest(null);
      loadQuests();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuest = async (id: string) => {
    if (!confirm('Are you sure you want to delete this quest?')) return;
    try {
      const { error } = await supabase.from('daily_quests').delete().eq('id', id);
      if (error) throw error;
      toast({ title: 'Quest deleted' });
      loadQuests();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const openBadgeDialog = (badge?: BadgeData) => {
    if (badge) {
      setEditingBadge(badge);
      setBadgeForm({
        name: badge.name,
        name_vi: badge.name_vi,
        description: badge.description,
        description_vi: badge.description_vi,
        icon: badge.icon,
        category: badge.category,
        xp_reward: badge.xp_reward,
        requirement_type: badge.requirement_type,
        requirement_value: badge.requirement_value,
        display_order: badge.display_order,
        is_active: badge.is_active,
      });
    } else {
      setEditingBadge(null);
      setBadgeForm({
        name: '',
        name_vi: '',
        description: '',
        description_vi: '',
        icon: '🏆',
        category: 'milestone',
        xp_reward: 10,
        requirement_type: 'images_created',
        requirement_value: 1,
        display_order: badges.length,
        is_active: true,
      });
    }
    setBadgeDialogOpen(true);
  };

  const openQuestDialog = (quest?: QuestData) => {
    if (quest) {
      setEditingQuest(quest);
      setQuestForm({
        title: quest.title,
        title_vi: quest.title_vi,
        description: quest.description,
        description_vi: quest.description_vi,
        icon: quest.icon,
        xp_reward: quest.xp_reward,
        quest_type: quest.quest_type,
        target_count: quest.target_count,
        is_weekly: quest.is_weekly,
        is_active: quest.is_active,
        display_order: quest.display_order,
      });
    } else {
      setEditingQuest(null);
      setQuestForm({
        title: '',
        title_vi: '',
        description: '',
        description_vi: '',
        icon: '📋',
        xp_reward: 10,
        quest_type: 'login',
        target_count: 1,
        is_weekly: false,
        is_active: true,
        display_order: quests.length,
      });
    }
    setQuestDialogOpen(true);
  };

  if (adminLoading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      </AdminLayout>
    );
  }

  if (!isAdmin) {
    return (
      <AdminLayout>
        <div className="text-center py-16">
          <p className="text-muted-foreground">Access denied</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Trophy className="w-8 h-8 text-yellow-500" />
            Gamification Management
          </h1>
          <p className="text-muted-foreground">Manage badges, quests, and XP rewards</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6 text-center">
              <Trophy className="w-8 h-8 mx-auto text-yellow-500 mb-2" />
              <p className="text-2xl font-bold">{badges.length}</p>
              <p className="text-sm text-muted-foreground">Total Badges</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <Target className="w-8 h-8 mx-auto text-green-500 mb-2" />
              <p className="text-2xl font-bold">{quests.length}</p>
              <p className="text-sm text-muted-foreground">Total Quests</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <Calendar className="w-8 h-8 mx-auto text-blue-500 mb-2" />
              <p className="text-2xl font-bold">{quests.filter(q => !q.is_weekly).length}</p>
              <p className="text-sm text-muted-foreground">Daily Quests</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <Star className="w-8 h-8 mx-auto text-purple-500 mb-2" />
              <p className="text-2xl font-bold">{quests.filter(q => q.is_weekly).length}</p>
              <p className="text-sm text-muted-foreground">Weekly Quests</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="badges">
          <TabsList>
            <TabsTrigger value="badges" className="flex items-center gap-2">
              <Trophy className="w-4 h-4" />
              Badges
            </TabsTrigger>
            <TabsTrigger value="quests" className="flex items-center gap-2">
              <Target className="w-4 h-4" />
              Quests
            </TabsTrigger>
          </TabsList>

          {/* Badges Tab */}
          <TabsContent value="badges">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Badges</CardTitle>
                <Button onClick={() => openBadgeDialog()}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Badge
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Icon</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Requirement</TableHead>
                      <TableHead>XP</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {badges.map((badge) => (
                      <TableRow key={badge.id}>
                        <TableCell className="text-2xl">{badge.icon}</TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{badge.name}</p>
                            <p className="text-sm text-muted-foreground">{badge.name_vi}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{badge.category}</Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">
                            {badge.requirement_type}: {badge.requirement_value}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge className="bg-amber-500">{badge.xp_reward} XP</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={badge.is_active ? 'default' : 'secondary'}>
                            {badge.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button size="sm" variant="ghost" onClick={() => openBadgeDialog(badge)}>
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => handleDeleteBadge(badge.id)}>
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Quests Tab */}
          <TabsContent value="quests">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Quests</CardTitle>
                <Button onClick={() => openQuestDialog()}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Quest
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Icon</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Target</TableHead>
                      <TableHead>XP</TableHead>
                      <TableHead>Weekly</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {quests.map((quest) => (
                      <TableRow key={quest.id}>
                        <TableCell className="text-2xl">{quest.icon}</TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{quest.title}</p>
                            <p className="text-sm text-muted-foreground">{quest.title_vi}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{quest.quest_type}</Badge>
                        </TableCell>
                        <TableCell>{quest.target_count}</TableCell>
                        <TableCell>
                          <Badge className="bg-amber-500">{quest.xp_reward} XP</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={quest.is_weekly ? 'default' : 'secondary'}>
                            {quest.is_weekly ? 'Weekly' : 'Daily'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={quest.is_active ? 'default' : 'secondary'}>
                            {quest.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button size="sm" variant="ghost" onClick={() => openQuestDialog(quest)}>
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => handleDeleteQuest(quest.id)}>
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Badge Dialog */}
        <Dialog open={badgeDialogOpen} onOpenChange={setBadgeDialogOpen}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingBadge ? 'Edit Badge' : 'Create Badge'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Name (EN)</Label>
                  <Input value={badgeForm.name} onChange={(e) => setBadgeForm({ ...badgeForm, name: e.target.value })} />
                </div>
                <div>
                  <Label>Name (VI)</Label>
                  <Input value={badgeForm.name_vi} onChange={(e) => setBadgeForm({ ...badgeForm, name_vi: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Description (EN)</Label>
                  <Textarea value={badgeForm.description} onChange={(e) => setBadgeForm({ ...badgeForm, description: e.target.value })} />
                </div>
                <div>
                  <Label>Description (VI)</Label>
                  <Textarea value={badgeForm.description_vi} onChange={(e) => setBadgeForm({ ...badgeForm, description_vi: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Icon (Emoji)</Label>
                  <Input value={badgeForm.icon} onChange={(e) => setBadgeForm({ ...badgeForm, icon: e.target.value })} />
                </div>
                <div>
                  <Label>XP Reward</Label>
                  <Input type="number" value={badgeForm.xp_reward} onChange={(e) => setBadgeForm({ ...badgeForm, xp_reward: parseInt(e.target.value) })} />
                </div>
                <div>
                  <Label>Display Order</Label>
                  <Input type="number" value={badgeForm.display_order} onChange={(e) => setBadgeForm({ ...badgeForm, display_order: parseInt(e.target.value) })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Category</Label>
                  <Select value={badgeForm.category} onValueChange={(v) => setBadgeForm({ ...badgeForm, category: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {BADGE_CATEGORIES.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Requirement Type</Label>
                  <Select value={badgeForm.requirement_type} onValueChange={(v) => setBadgeForm({ ...badgeForm, requirement_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {REQUIREMENT_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Requirement Value</Label>
                  <Input type="number" value={badgeForm.requirement_value} onChange={(e) => setBadgeForm({ ...badgeForm, requirement_value: parseInt(e.target.value) })} />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <Switch checked={badgeForm.is_active} onCheckedChange={(v) => setBadgeForm({ ...badgeForm, is_active: v })} />
                  <Label>Active</Label>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setBadgeDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSaveBadge} disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Quest Dialog */}
        <Dialog open={questDialogOpen} onOpenChange={setQuestDialogOpen}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingQuest ? 'Edit Quest' : 'Create Quest'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Title (EN)</Label>
                  <Input value={questForm.title} onChange={(e) => setQuestForm({ ...questForm, title: e.target.value })} />
                </div>
                <div>
                  <Label>Title (VI)</Label>
                  <Input value={questForm.title_vi} onChange={(e) => setQuestForm({ ...questForm, title_vi: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Description (EN)</Label>
                  <Textarea value={questForm.description} onChange={(e) => setQuestForm({ ...questForm, description: e.target.value })} />
                </div>
                <div>
                  <Label>Description (VI)</Label>
                  <Textarea value={questForm.description_vi} onChange={(e) => setQuestForm({ ...questForm, description_vi: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Icon (Emoji)</Label>
                  <Input value={questForm.icon} onChange={(e) => setQuestForm({ ...questForm, icon: e.target.value })} />
                </div>
                <div>
                  <Label>XP Reward</Label>
                  <Input type="number" value={questForm.xp_reward} onChange={(e) => setQuestForm({ ...questForm, xp_reward: parseInt(e.target.value) })} />
                </div>
                <div>
                  <Label>Target Count</Label>
                  <Input type="number" value={questForm.target_count} onChange={(e) => setQuestForm({ ...questForm, target_count: parseInt(e.target.value) })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Quest Type</Label>
                  <Select value={questForm.quest_type} onValueChange={(v) => setQuestForm({ ...questForm, quest_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {QUEST_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Display Order</Label>
                  <Input type="number" value={questForm.display_order} onChange={(e) => setQuestForm({ ...questForm, display_order: parseInt(e.target.value) })} />
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <Switch checked={questForm.is_weekly} onCheckedChange={(v) => setQuestForm({ ...questForm, is_weekly: v })} />
                  <Label>Weekly Quest</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={questForm.is_active} onCheckedChange={(v) => setQuestForm({ ...questForm, is_active: v })} />
                  <Label>Active</Label>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setQuestDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSaveQuest} disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
