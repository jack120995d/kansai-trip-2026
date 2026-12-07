import { Languages, Siren } from 'lucide-react';
import { useState } from 'react';
import { useNow } from '@/lib/hooks';
import { Button, ErrorBoundary } from '@/ui';
import { BudgetCard } from './BudgetCard';
import { EmergencyCard } from './EmergencyCard';
import { Hero } from './Hero';
import { resolvePhase } from './logic';
import { PinnedReminders, ReminderList } from './RemindersCard';
import { StaffCard } from './StaffCard';
import { TravelCards } from './TravelCards';
import { scrollToSection } from './util';
import { WeatherCard } from './WeatherCard';
import { WeekSummary } from './WeekSummary';
import s from './dashboard.module.css';

/**
 * 總覽：摘要在前、細節在後。
 * 每個區塊各包一層 ErrorBoundary，單一區塊壞掉不會拖垮整頁。
 */
export function DashboardPage() {
  const now = useNow(30000);
  const phase = resolvePhase(now);
  const [phrasePickerOpen, setPhrasePickerOpen] = useState(false);

  return (
    <div className={s.page}>
      <ErrorBoundary area="總覽主視覺" resetKey={phase}>
        <Hero phase={phase} now={now} />
      </ErrorBoundary>

      <nav className={s.quick} aria-label="快速入口">
        <Button icon={<Languages />} onClick={() => setPhrasePickerOpen(true)}>
          日文卡
        </Button>
        <Button icon={<Siren />} onClick={() => scrollToSection('dash-emergency')}>
          緊急電話
        </Button>
      </nav>

      <ErrorBoundary area="重要提醒">
        <PinnedReminders now={now} phase={phase} />
      </ErrorBoundary>
      <ErrorBoundary area="天氣">
        <WeatherCard now={now} phase={phase} />
      </ErrorBoundary>
      <ErrorBoundary area="七日摘要">
        <WeekSummary now={now} phase={phase} />
      </ErrorBoundary>
      <ErrorBoundary area="預算一覽">
        <BudgetCard />
      </ErrorBoundary>
      <ErrorBoundary area="待辦清單">
        <ReminderList now={now} />
      </ErrorBoundary>
      <ErrorBoundary area="航班與住宿">
        <TravelCards />
      </ErrorBoundary>
      <ErrorBoundary area="給店員看">
        <StaffCard pickerOpen={phrasePickerOpen} onClosePicker={() => setPhrasePickerOpen(false)} />
      </ErrorBoundary>
      <ErrorBoundary area="緊急資訊">
        <EmergencyCard />
      </ErrorBoundary>
    </div>
  );
}
