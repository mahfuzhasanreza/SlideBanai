import { Progress } from "@/components/ui/progress";

interface ProgressWithTextProps {
  label: string;
  value: number;
  showPercentage?: boolean;
  size?: "sm" | "md" | "lg";
  /** Color the bar red → green based on the value. */
  colorByValue?: boolean;
}

export default function ProgressWithText({
  label,
  value,
  showPercentage = true,
  size = "md",
  colorByValue = false,
}: ProgressWithTextProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const textSize = { sm: "text-xs", md: "text-sm", lg: "text-base" }[size];
  const barHeight = { sm: "h-1.5", md: "h-2", lg: "h-3" }[size];

  const indicatorColor = () => {
    if (!colorByValue) return "";
    if (clamped >= 80) return "bg-green-500";
    if (clamped >= 60) return "bg-blue-500";
    if (clamped >= 40) return "bg-yellow-500";
    if (clamped >= 20) return "bg-orange-500";
    return "bg-red-500";
  };

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between">
        <span className={`font-medium ${textSize}`}>{label}</span>
        {showPercentage && <span className={`${textSize} text-gray-500`}>{Math.round(clamped)}%</span>}
      </div>
      <Progress value={clamped} className={barHeight} indicatorClassName={indicatorColor()} />
    </div>
  );
}

export { ProgressWithText };
