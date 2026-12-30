import { useAnalyst } from '../hooks/useAnalyst.js';
import Spinner from '../components/common/Spinner.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import Button from '../components/common/Button.jsx';
import HandleImportPanel from '../components/analyst/HandleImportPanel.jsx';
import PerformanceOverview from '../components/analyst/PerformanceOverview.jsx';
import TopicHeatmap from '../components/analyst/TopicHeatmap.jsx';
import StrengthsWeaknesses from '../components/analyst/StrengthsWeaknesses.jsx';
import ActionRoadmap from '../components/analyst/ActionRoadmap.jsx';
import ReportComparison from '../components/analyst/ReportComparison.jsx';
import MentorChat from '../components/analyst/MentorChat.jsx';

export default function AnalystPage() {
  const {
    overview,
    reports,
    messages,
    loading,
    error,
    syncing,
    importing,
    generating,
    chatBusy,
    offlineMode,
    timeRange,
    setTimeRange,
    actionError,
    actionNotice,
    reload,
    syncHandles,
    loadDemo,
    clearDemo,
    importHistory,
    generateReport,
    toggleTask,
    askMentor,
  } = useAnalyst();

  if (loading) {
    return (
      <div className="py-20 text-center">
        <Spinner label="Loading AI Performance Analyst" />
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Could not load AI Performance Analyst" message={error} onRetry={reload} />;
  }

  const analytics = overview?.analytics;
  const hasAnyData = Boolean(analytics?.dataAvailability?.hasAnyData);
  const isSimulated = Boolean(analytics?.isSimulated);
  const topicCount = analytics?.topics?.length || 35;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">AI Performance Analyst</h1>
          <p className="mt-1 text-sm text-muted sm:text-base">Analyze your multi-platform contest history, inspect {topicCount} DSA topics, and track a personalized prep roadmap.</p>
        </div>
        <nav aria-label="Analyst sections" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 text-xs font-semibold sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          <a href="#overview" className="shrink-0 whitespace-nowrap rounded border border-line bg-surface px-2.5 py-1.5 text-ink hover:border-pine sm:py-1">Overview</a>
          <a href="#topics" className="shrink-0 whitespace-nowrap rounded border border-line bg-surface px-2.5 py-1.5 text-ink hover:border-pine sm:py-1">Topics ({topicCount})</a>
          <a href="#strengths-weaknesses" className="shrink-0 whitespace-nowrap rounded border border-line bg-surface px-2.5 py-1.5 text-ink hover:border-pine sm:py-1">Strengths &amp; Weaknesses</a>
          <a href="#roadmap" className="shrink-0 whitespace-nowrap rounded border border-line bg-surface px-2.5 py-1.5 text-ink hover:border-pine sm:py-1">AI Roadmap</a>
          <a href="#mentor" className="shrink-0 whitespace-nowrap rounded border border-line bg-surface px-2.5 py-1.5 text-ink hover:border-pine sm:py-1">AI Mentor</a>
        </nav>
      </div>

      {(isSimulated || offlineMode) && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-md border border-pine/30 bg-pine-soft/40 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <strong className="text-pine-dark">
              {offlineMode ? 'Offline Simulation Mode Active:' : 'Simulated Offline Sample Data Active:'}
            </strong>{' '}
            <span className="text-ink">
              Charts, {topicCount}-topic metrics, and coaching reports below are running on deterministic offline simulation data. Sync real handles or import CSV/JSON anytime to replace it.
            </span>
          </div>
          {isSimulated && (
            <Button variant="secondary" size="sm" onClick={clearDemo} disabled={syncing}>
              Clear Demo Data
            </Button>
          )}
        </div>
      )}

      {actionNotice && (
        <p role="status" className="rounded-md bg-pine-soft px-4 py-2.5 text-sm text-pine-dark">
          {actionNotice}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded-md border border-live/30 bg-amber-soft px-4 py-2.5 text-sm text-live">
          {actionError}
        </p>
      )}

      <HandleImportPanel
        handles={overview?.handles}
        platformStatus={analytics?.platformStatus}
        isSimulated={isSimulated}
        syncing={syncing}
        importing={importing}
        onSync={syncHandles}
        onImport={importHistory}
        onLoadDemo={loadDemo}
        onClearDemo={clearDemo}
      />

      <PerformanceOverview
        analytics={analytics}
        timeRange={timeRange}
        onTimeRangeChange={setTimeRange}
        onLoadDemo={loadDemo}
        demoBusy={syncing}
      />

      <TopicHeatmap topics={analytics?.topics || []} />

      <StrengthsWeaknesses
        strengths={analytics?.strengths || []}
        weaknesses={analytics?.weaknesses || []}
        notPracticedTopics={analytics?.notPracticedTopics || []}
        problemSolvingAnalysis={analytics?.problemSolvingAnalysis}
      />

      <ActionRoadmap
        latestReport={overview?.latestReport}
        reportStale={overview?.reportStale}
        hasAnyData={hasAnyData}
        generating={generating}
        offlineMode={offlineMode}
        onGenerate={generateReport}
        onToggleTask={toggleTask}
        upcomingContests={analytics?.upcomingContests || []}
        recommendedProblems={analytics?.recommendedProblems || []}
      />

      <ReportComparison reports={reports} comparison={overview?.comparison} />

      <MentorChat
        messages={messages}
        busy={chatBusy}
        offlineMode={offlineMode}
        onAsk={askMentor}
      />
    </div>
  );
}
