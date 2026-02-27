export declare function readFile(filePath: string): Promise<string>;
export declare function writeFile(filePath: string, content: string): Promise<void>;
export declare function ensureDir(dirPath: string): Promise<void>;
export declare function exists(targetPath: string): Promise<boolean>;
export interface FileEntry {
    name: string;
    path: string;
    isDirectory: boolean;
    sizeBytes: number;
    extension: string;
}
export declare function listDirectory(dirPath: string, recursive?: boolean, extensions?: string[]): Promise<FileEntry[]>;
export declare function readJsonFile<T>(filePath: string): Promise<T | null>;
export declare function writeJsonFile<T>(filePath: string, data: T): Promise<void>;
