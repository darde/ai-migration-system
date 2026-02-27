export type MigrationType = "react-class-to-hooks" | "commonjs-to-esm" | "express-to-fastify" | "custom";
export type MigrationStatus = "pending" | "analyzing" | "planning" | "executing" | "verifying" | "completed" | "failed" | "paused";
export interface MigrationSession {
    id: string;
    type: MigrationType;
    sourcePath: string;
    outputPath: string;
    status: MigrationStatus;
    createdAt: number;
    updatedAt: number;
    plan?: MigrationPlan;
    analysisResult?: AnalysisResult;
    verificationResult?: VerificationResult;
}
export interface AnalysisResult {
    framework: string;
    totalFiles: number;
    filesToMigrate: FileInfo[];
    dependencies: DependencyGraph;
    patterns: DetectedPattern[];
}
export interface FileInfo {
    path: string;
    relativePath: string;
    sizeBytes: number;
    extension: string;
    hasDefaultExport: boolean;
    imports: string[];
    exports: string[];
    patterns: string[];
}
export interface DependencyGraph {
    nodes: string[];
    edges: Array<{
        from: string;
        to: string;
    }>;
}
export interface DetectedPattern {
    name: string;
    description: string;
    files: string[];
    migrationStrategy: string;
}
export interface MigrationPlan {
    id: string;
    sessionId: string;
    steps: MigrationStep[];
    estimatedStepCount: number;
    createdAt: number;
}
export interface MigrationStep {
    id: string;
    order: number;
    title: string;
    description: string;
    filePath: string;
    action: StepAction;
    dependsOn: string[];
    status: StepStatus;
    result?: StepResult;
}
export type StepAction = "transform-file" | "update-imports" | "add-dependency" | "remove-dependency" | "create-file" | "delete-file" | "run-command";
export type StepStatus = "pending" | "in-progress" | "completed" | "failed" | "skipped";
export interface StepResult {
    success: boolean;
    diff?: string;
    error?: string;
    durationMs: number;
}
export interface VerificationResult {
    passed: boolean;
    checks: VerificationCheck[];
    summary: string;
}
export interface VerificationCheck {
    name: string;
    passed: boolean;
    details: string;
    severity: "error" | "warning" | "info";
}
