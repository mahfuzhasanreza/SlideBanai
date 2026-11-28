import { useState } from "react";
import { CircleCheckBig, Dumbbell, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface ImprovementTip {
  area: string;
  tip: string;
  /** 0..1 — higher is more important */
  importance: number;
}

interface ImprovementTipsProps {
  improvementTips: ImprovementTip[];
  strengths: string[];
  practiceExercises: string[];
}

function priorityLabel(importance: number) {
  return importance >= 0.8 ? "High Priority" : importance >= 0.5 ? "Medium Priority" : "Low Priority";
}

function priorityVariant(importance: number): "destructive" | "default" | "secondary" {
  return importance >= 0.8 ? "destructive" : importance >= 0.5 ? "default" : "secondary";
}

function priorityBorder(importance: number) {
  return importance >= 0.8
    ? "border-l-4 border-l-destructive"
    : importance >= 0.5
      ? "border-l-4 border-l-primary"
      : "border-l-4 border-l-muted";
}

export function ImprovementTips({ improvementTips, strengths, practiceExercises }: ImprovementTipsProps) {
  const [activeTab, setActiveTab] = useState("improvements");
  const sortedTips = [...improvementTips].sort((a, b) => b.importance - a.importance);

  const empty = (text: string) => (
    <div className="text-center py-6 border rounded-lg">
      <p className="text-gray-500">{text}</p>
    </div>
  );

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="improvements" className="flex items-center gap-2">
            <TriangleAlert className="h-4 w-4" />
            Improvements
          </TabsTrigger>
          <TabsTrigger value="strengths" className="flex items-center gap-2">
            <CircleCheckBig className="h-4 w-4" />
            Strengths
          </TabsTrigger>
          <TabsTrigger value="exercises" className="flex items-center gap-2">
            <Dumbbell className="h-4 w-4" />
            Exercises
          </TabsTrigger>
        </TabsList>

        <TabsContent value="improvements" className="space-y-4 mt-4">
          <p className="text-sm text-gray-600">Here are some key areas for improvement, listed in order of priority.</p>
          {sortedTips.length > 0
            ? (
              <div className="grid gap-4">
                {sortedTips.map((tip, i) => (
                  <Card key={i} className={priorityBorder(tip.importance)}>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-center">
                        <CardTitle className="text-base">{tip.area}</CardTitle>
                        <Badge variant={priorityVariant(tip.importance)}>{priorityLabel(tip.importance)}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm">{tip.tip}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )
            : empty("No improvement tips available")}
        </TabsContent>

        <TabsContent value="strengths" className="space-y-4 mt-4">
          <p className="text-sm text-gray-600">These areas stood out as your presentation strengths.</p>
          {strengths.length > 0
            ? (
              <div className="space-y-3">
                {strengths.map((s, i) => (
                  <div key={i} className="flex gap-3 items-start">
                    <div className="mt-0.5">
                      <CircleCheckBig className="h-5 w-5 text-green-500" />
                    </div>
                    <p className="text-sm">{s}</p>
                  </div>
                ))}
              </div>
            )
            : empty("No strengths identified yet")}
        </TabsContent>

        <TabsContent value="exercises" className="space-y-4 mt-4">
          <p className="text-sm text-gray-600">Practice these exercises to improve your presentation skills.</p>
          {practiceExercises.length > 0
            ? (
              <div className="space-y-3">
                {practiceExercises.map((ex, i) => (
                  <Card key={i}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">Exercise {i + 1}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm">{ex}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )
            : empty("No practice exercises available")}
        </TabsContent>
      </Tabs>
    </div>
  );
}
