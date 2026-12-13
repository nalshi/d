import React from 'react';
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  Briefcase,
  Calculator,
  Code2,
  Cpu,
  Database,
  FolderKanban,
  Globe,
  GraduationCap,
  Laptop,
  Layers,
  Megaphone,
  Palette,
  Rocket,
  Server,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';

export const AVAILABLE_FIELD_ICONS: Array<{ name: string; label: string }> = [
  { name: 'Server', label: 'خوادم وتقنية' },
  { name: 'Code2', label: 'برمجة وتطوير' },
  { name: 'Palette', label: 'تصميم وإبداع' },
  { name: 'Megaphone', label: 'تسويق رقمي' },
  { name: 'Briefcase', label: 'إدارة أعمال' },
  { name: 'Calculator', label: 'محاسبة ومالية' },
  { name: 'Users', label: 'موارد بشرية' },
  { name: 'FolderKanban', label: 'إدارة مشاريع' },
  { name: 'ShieldCheck', label: 'أمن سيبراني' },
  { name: 'BarChart3', label: 'تحليل بيانات' },
  { name: 'BrainCircuit', label: 'ذكاء اصطناعي' },
  { name: 'Rocket', label: 'ريادة أعمال' },
  { name: 'Laptop', label: 'حاسب وتقنية' },
  { name: 'Database', label: 'قواعد بيانات' },
  { name: 'Cpu', label: 'هندسة وتقنية' },
  { name: 'Globe', label: 'شبكات وعالمية' },
  { name: 'TrendingUp', label: 'تطوير ونمو' },
  { name: 'Layers', label: 'أنظمة متكاملة' },
  { name: 'BookOpen', label: 'تعليم وتدريب' },
  { name: 'GraduationCap', label: 'تأهيل أكاديمي' },
];

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Server,
  Code2,
  Palette,
  Megaphone,
  Briefcase,
  Calculator,
  Users,
  FolderKanban,
  ShieldCheck,
  BarChart3,
  BrainCircuit,
  Rocket,
  Laptop,
  Database,
  Cpu,
  Globe,
  TrendingUp,
  Layers,
  BookOpen,
  GraduationCap,
};

export function FieldIcon({
  name,
  className = 'w-6 h-6',
}: {
  name?: string | null;
  className?: string;
}) {
  const IconComp = (name && ICON_MAP[name]) || Laptop;
  return <IconComp className={className} />;
}
