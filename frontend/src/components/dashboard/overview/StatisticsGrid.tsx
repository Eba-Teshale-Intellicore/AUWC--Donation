import { HandCoins, CheckCircle2, Clock3 } from "lucide-react";

import StatCard from "./StatCard";

const statistics = [
  {
    title: "Total Donations",
    value: "0 ETB",
    description: "Total amount received",
    icon: <HandCoins size={21} />,
  },
  {
    title: "Successful Donations",
    value: "0",
    description: "Confirmed payments",
    icon: <CheckCircle2 size={21} />,
  },
  {
    title: "Pending Donations",
    value: "0",
    description: "Awaiting payment confirmation",
    icon: <Clock3 size={21} />,
  },
];

export default function StatisticsGrid() {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 sm:gap-5">
      {statistics.map((stat) => (
        <StatCard
          key={stat.title}
          title={stat.title}
          value={stat.value}
          description={stat.description}
          icon={stat.icon}
        />
      ))}
    </section>
  );
}
