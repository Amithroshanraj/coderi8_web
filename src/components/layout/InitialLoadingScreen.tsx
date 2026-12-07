import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import "@/components/layout/InitialLoadingScreen.css";

const codeLines = [
  "@SpringBootApplication",
  "public class CodeRi8Application {",
  "  public static void main(String[] args) {",
  "    SpringApplication.run(",
  "      CodeRi8Application.class, args);",
  "  }",
  "}",
];

type InitialLoadingScreenProps = {
  children: ReactNode;
  afterLoad?: ReactNode;
};

export const InitialLoadingScreen = ({
  children,
  afterLoad,
}: InitialLoadingScreenProps) => {
  const [phase, setPhase] = useState<"loading" | "exiting" | "complete">(
    "loading",
  );

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reducedMotion) {
      const timer = window.setTimeout(() => setPhase("complete"), 100);
      return () => window.clearTimeout(timer);
    }

    const exitTimer = window.setTimeout(() => setPhase("exiting"), 1120);
    const completeTimer = window.setTimeout(() => setPhase("complete"), 1420);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(completeTimer);
    };
  }, []);

  return (
    <div className="initial-loading-gate">
      <div
        className="initial-loading-content"
        data-visible={phase !== "loading"}
        aria-hidden={phase === "loading"}
      >
        {children}
      </div>

      {phase === "complete" && afterLoad}

      {phase !== "complete" && (
        <div
          className="initial-loading-screen"
          data-exiting={phase === "exiting"}
          role="status"
          aria-label="Loading CodeRi8"
        >
          <div className="initial-loading-editor">
            <div className="initial-loading-editor-header">
              <span className="initial-loading-window-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="initial-loading-file">CodeRi8Application.java</span>
              <span className="initial-loading-brand">CodeRi8</span>
            </div>

            <div className="initial-loading-code" aria-hidden="true">
              {codeLines.map((line, index) => {
                const typingStyle = {
                  "--line-chars": line.length,
                  "--typed-width": `${line.length}ch`,
                  "--typing-delay": `${index * 90}ms`,
                } as CSSProperties;

                return (
                  <div className="initial-loading-code-row" key={line}>
                    <span className="initial-loading-line-number">
                      {index + 1}
                    </span>
                    <span
                      className="initial-loading-typed-line"
                      style={typingStyle}
                    >
                      {line}
                    </span>
                  </div>
                );
              })}
              <span className="initial-loading-cursor" />
            </div>

            <div className="initial-loading-progress" aria-hidden="true">
              <span />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
