import fs from "fs/promises";
import type { Dirent } from "fs";
import path from "path";

export async function readFile(filePath: string): Promise<string> {
  return fs.readFile(filePath, "utf-8");
}

export async function writeFile(
  filePath: string,
  content: string
): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, content, "utf-8");
}

export async function ensureDir(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}

export async function exists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  sizeBytes: number;
  extension: string;
}

export async function listDirectory(
  dirPath: string,
  recursive = false,
  extensions?: string[]
): Promise<FileEntry[]> {
  const entries: FileEntry[] = [];
  await walkDir(dirPath, dirPath, recursive, extensions, entries);
  return entries;
}

async function walkDir(
  rootPath: string,
  currentPath: string,
  recursive: boolean,
  extensions: string[] | undefined,
  results: FileEntry[]
): Promise<void> {
  let dirents: Dirent[];
  try {
    dirents = await fs.readdir(currentPath, {
      withFileTypes: true,
      encoding: "utf-8",
    }) as Dirent[];
  } catch {
    return;
  }

  for (const dirent of dirents) {
    const name = dirent.name as unknown as string;
    const fullPath = path.join(currentPath, name);
    const ext = path.extname(name);

    if (dirent.isDirectory()) {
      if (name === "node_modules" || name === ".git" || name === "dist") {
        continue;
      }
      results.push({
        name,
        path: fullPath,
        isDirectory: true,
        sizeBytes: 0,
        extension: "",
      });
      if (recursive) {
        await walkDir(rootPath, fullPath, recursive, extensions, results);
      }
    } else {
      if (extensions && extensions.length > 0 && !extensions.includes(ext)) {
        continue;
      }
      let sizeBytes = 0;
      try {
        const stat = await fs.stat(fullPath);
        sizeBytes = stat.size;
      } catch {
        // ignore
      }
      results.push({
        name,
        path: fullPath,
        isDirectory: false,
        sizeBytes,
        extension: ext,
      });
    }
  }
}

export async function readJsonFile<T>(filePath: string): Promise<T | null> {
  try {
    const content = await readFile(filePath);
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

export async function writeJsonFile<T>(
  filePath: string,
  data: T
): Promise<void> {
  await writeFile(filePath, JSON.stringify(data, null, 2));
}
