
"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

type WeightEntry = {
  date: string;
  weight: number;
};

export default function WeightChart({
  entries,
}: {
  entries: WeightEntry[];
}) {
  if (entries.length < 2) {
    return (
      <div className="py-16 text-center text-slate-500">
        Add at least two measurements to display your weight graph.
      </div>
    );
  }

  const data = entries.map((entry) => ({
    ...entry,
    timestamp: new Date(entry.date + "T00:00:00Z").getTime(),
  }));

  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 15, bottom: 10, left: 0 }}
        >
          <CartesianGrid
            stroke="#e2e8f0"
            strokeDasharray="4 4"
            vertical={false}
          />

          <XAxis
            dataKey="timestamp"
            type="number"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(value) =>
              new Date(value).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                timeZone: "UTC",
              })
            }
            tick={{ fontSize: 11 }}
            tickCount={5}
          />

          <YAxis
            domain={["auto", "auto"]}
            unit=" kg"
            tick={{ fontSize: 11 }}
            width={65}
          />

          <Tooltip
            labelFormatter={(value) =>
              new Date(Number(value)).toLocaleDateString("en-IN", {
                timeZone: "UTC",
              })
            }
          />

          <Line
            type="linear"
            dataKey="weight"
            name="Weight (kg)"
            stroke="#047857"
            strokeWidth={3}
            dot={{ r: 3, fill: "#047857" }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
    