import { useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { 
  Camera, 
  Brain, 
  Database, 
  Bell,
  Save
} from 'lucide-react';
import { toast } from 'sonner';
import { InstitutionSettings } from '@/components/settings/InstitutionSettings';

export default function Settings() {
  const [captureSettings, setCaptureSettings] = useState({
    interval: 3,
    resolution: '640x480',
    autoStart: false,
  });

  const [modelSettings, setModelSettings] = useState({
    confidenceThreshold: 0.6,
    minFaceSize: 50,
    enableFaceRecognition: true,
    enableEmotionDetection: true,
  });

  const [notifications, setNotifications] = useState({
    lowEngagement: true,
    sessionStart: true,
    sessionEnd: true,
  });

  const handleSave = () => {
    toast.info('These preview controls are not connected to classroom processing yet. Institution and meeting-link settings save separately above.');
  };

  return (
    <MainLayout>
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground mt-1">
          Configure system parameters and preferences
        </p>
      </header>

      <InstitutionSettings />
      <Tabs defaultValue="capture" className="space-y-6">
        <TabsList className="glass-card p-1">
          <TabsTrigger value="capture" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Camera className="h-4 w-4 mr-2" />
            Capture
          </TabsTrigger>
          <TabsTrigger value="model" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Brain className="h-4 w-4 mr-2" />
            Model
          </TabsTrigger>
          <TabsTrigger value="database" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Database className="h-4 w-4 mr-2" />
            Database
          </TabsTrigger>
          <TabsTrigger value="notifications" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Bell className="h-4 w-4 mr-2" />
            Notifications
          </TabsTrigger>
        </TabsList>

        {/* Capture Settings */}
        <TabsContent value="capture" className="space-y-6">
          <Card className="glass-card border-border">
            <CardHeader>
              <CardTitle>Capture Settings</CardTitle>
              <CardDescription>
                Configure camera capture parameters for frame-based detection
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Capture Interval</Label>
                    <span className="text-sm text-muted-foreground">
                      {captureSettings.interval} seconds
                    </span>
                  </div>
                  <Slider
                    value={[captureSettings.interval]}
                    onValueChange={([value]) => 
                      setCaptureSettings({ ...captureSettings, interval: value })
                    }
                    min={1}
                    max={10}
                    step={1}
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground">
                    Time between each frame capture (recommended: 3-5 seconds)
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="resolution">Resolution</Label>
                  <Input
                    id="resolution"
                    value={captureSettings.resolution}
                    onChange={(e) => 
                      setCaptureSettings({ ...captureSettings, resolution: e.target.value })
                    }
                    placeholder="640x480"
                  />
                  <p className="text-xs text-muted-foreground">
                    Camera capture resolution (width x height)
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Auto-start Capture</Label>
                    <p className="text-xs text-muted-foreground">
                      Automatically start capturing when a session begins
                    </p>
                  </div>
                  <Switch
                    checked={captureSettings.autoStart}
                    onCheckedChange={(checked) => 
                      setCaptureSettings({ ...captureSettings, autoStart: checked })
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Model Settings */}
        <TabsContent value="model" className="space-y-6">
          <Card className="glass-card border-border">
            <CardHeader>
              <CardTitle>Model Configuration</CardTitle>
              <CardDescription>
                Configure deep learning model parameters for face and emotion detection
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Confidence Threshold</Label>
                    <span className="text-sm text-muted-foreground">
                      {Math.round(modelSettings.confidenceThreshold * 100)}%
                    </span>
                  </div>
                  <Slider
                    value={[modelSettings.confidenceThreshold]}
                    onValueChange={([value]) => 
                      setModelSettings({ ...modelSettings, confidenceThreshold: value })
                    }
                    min={0.3}
                    max={0.95}
                    step={0.05}
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground">
                    Minimum confidence score for emotion predictions
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Minimum Face Size</Label>
                    <span className="text-sm text-muted-foreground">
                      {modelSettings.minFaceSize}px
                    </span>
                  </div>
                  <Slider
                    value={[modelSettings.minFaceSize]}
                    onValueChange={([value]) => 
                      setModelSettings({ ...modelSettings, minFaceSize: value })
                    }
                    min={20}
                    max={150}
                    step={10}
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground">
                    Minimum detected face size in pixels
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Face Recognition</Label>
                    <p className="text-xs text-muted-foreground">
                      Enable automatic student identification
                    </p>
                  </div>
                  <Switch
                    checked={modelSettings.enableFaceRecognition}
                    onCheckedChange={(checked) => 
                      setModelSettings({ ...modelSettings, enableFaceRecognition: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Emotion Detection</Label>
                    <p className="text-xs text-muted-foreground">
                      Enable real-time emotion classification
                    </p>
                  </div>
                  <Switch
                    checked={modelSettings.enableEmotionDetection}
                    onCheckedChange={(checked) => 
                      setModelSettings({ ...modelSettings, enableEmotionDetection: checked })
                    }
                  />
                </div>
              </div>

              <div className="p-4 rounded-lg bg-secondary/30">
                <h4 className="text-sm font-medium text-foreground mb-2">
                  Emotion Classes
                </h4>
                <div className="flex flex-wrap gap-2">
                  {['Engagement', 'Confusion', 'Boredom', 'Frustration'].map((emotion) => (
                    <span
                      key={emotion}
                      className="px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary"
                    >
                      {emotion}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Fixed emotion classes as per academic research requirements
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Database Settings */}
        <TabsContent value="database" className="space-y-6">
          <Card className="glass-card border-border">
            <CardHeader>
              <CardTitle>Database Configuration</CardTitle>
              <CardDescription>
                View database connection and storage information
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4">
                <div className="p-4 rounded-lg bg-secondary/30">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-foreground">Status</span>
                    <span className="flex items-center gap-2 text-sm text-engagement">
                      <span className="h-2 w-2 rounded-full bg-engagement" />
                      Configured backend
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Supabase project selected by this deployment. Ownership and connectivity must be verified during backend migration.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-secondary/30">
                    <p className="text-2xl font-bold text-foreground">Supabase</p>
                    <p className="text-xs text-muted-foreground">PostgreSQL backend</p>
                  </div>
                  <div className="p-4 rounded-lg bg-secondary/30">
                    <p className="text-2xl font-bold text-foreground">RLS</p>
                    <p className="text-xs text-muted-foreground">Security</p>
                  </div>
                </div>

                <div className="text-xs text-muted-foreground">
                  <p className="font-medium mb-1">Tables:</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>students - Registered student records</li>
                    <li>sessions - Classroom session data</li>
                    <li>attendance - Attendance logs</li>
                    <li>emotion_logs - Emotion detection records</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notification Settings */}
        <TabsContent value="notifications" className="space-y-6">
          <Card className="glass-card border-border">
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>
                Configure system alerts and notifications
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Low Engagement Alert</Label>
                  <p className="text-xs text-muted-foreground">
                    Alert when class engagement drops below threshold
                  </p>
                </div>
                <Switch
                  checked={notifications.lowEngagement}
                  onCheckedChange={(checked) => 
                    setNotifications({ ...notifications, lowEngagement: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Session Start</Label>
                  <p className="text-xs text-muted-foreground">
                    Notify when a session is started
                  </p>
                </div>
                <Switch
                  checked={notifications.sessionStart}
                  onCheckedChange={(checked) => 
                    setNotifications({ ...notifications, sessionStart: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Session End</Label>
                  <p className="text-xs text-muted-foreground">
                    Notify when a session is completed
                  </p>
                </div>
                <Switch
                  checked={notifications.sessionEnd}
                  onCheckedChange={(checked) => 
                    setNotifications({ ...notifications, sessionEnd: checked })
                  }
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Save Button */}
      <div className="flex justify-end mt-8">
        <Button variant="glow" size="lg" onClick={handleSave}>
          <Save className="h-5 w-5" />
          Check preview settings
        </Button>
      </div>
    </MainLayout>
  );
}
