import { AppFrame } from "@/components/app-frame";
import { CoupleFogHeart } from "@/components/couple-fog-heart";

export function MemoriesLoading() {
  return (
    <AppFrame title="Our memories" className="memory-app-frame">
      <div className="memory-page skeleton-fade" aria-label="Loading memories">
        <section className="memory-intro memory-intro-skeleton" aria-hidden="true">
          <CoupleFogHeart me={null} partner={null} showEmptyAvatars className="memory-couple-visual" />
          <div className="memory-lock-copy">
            <div className="ui-skeleton mx-auto h-7 w-48 rounded-full" />
            <div className="ui-skeleton mx-auto mt-3 h-10 w-56 max-w-full rounded-card" />
          </div>
          <div className="ui-skeleton mx-auto mt-auto h-4 w-32 rounded-full" />
        </section>
        <div className="memory-content">
          <div className="ui-skeleton h-14 rounded-card" />
          <div className="ui-skeleton h-7 w-36 rounded-full" />
          <ol className="memory-timeline" aria-hidden="true">
            {Array.from({ length: 3 }, (_, index) => (
              <li className="memory-timeline-item" key={index}>
                <span className="memory-timeline-dot" />
                <div className="memory-timeline-card">
                  <div className="memory-preview-grid">
                    <span className="memory-preview memory-preview-1 ui-skeleton" />
                    <span className="memory-preview memory-preview-2 ui-skeleton" />
                    <span className="memory-preview memory-preview-3 ui-skeleton" />
                  </div>
                  <div className="memory-album-info">
                    <div className="space-y-2">
                      <div className="ui-skeleton h-4 w-32 rounded-full" />
                      <div className="ui-skeleton h-3 w-24 rounded-full" />
                    </div>
                    <div className="ui-skeleton h-5 w-16 rounded-full" />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </AppFrame>
  );
}
