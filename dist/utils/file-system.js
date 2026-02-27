"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.readFile = readFile;
exports.writeFile = writeFile;
exports.ensureDir = ensureDir;
exports.exists = exists;
exports.listDirectory = listDirectory;
exports.readJsonFile = readJsonFile;
exports.writeJsonFile = writeJsonFile;
const promises_1 = __importDefault(require("fs/promises"));
const path_1 = __importDefault(require("path"));
async function readFile(filePath) {
    return promises_1.default.readFile(filePath, "utf-8");
}
async function writeFile(filePath, content) {
    await ensureDir(path_1.default.dirname(filePath));
    await promises_1.default.writeFile(filePath, content, "utf-8");
}
async function ensureDir(dirPath) {
    await promises_1.default.mkdir(dirPath, { recursive: true });
}
async function exists(targetPath) {
    try {
        await promises_1.default.access(targetPath);
        return true;
    }
    catch {
        return false;
    }
}
async function listDirectory(dirPath, recursive = false, extensions) {
    const entries = [];
    await walkDir(dirPath, dirPath, recursive, extensions, entries);
    return entries;
}
async function walkDir(rootPath, currentPath, recursive, extensions, results) {
    let dirents;
    try {
        dirents = await promises_1.default.readdir(currentPath, {
            withFileTypes: true,
            encoding: "utf-8",
        });
    }
    catch {
        return;
    }
    for (const dirent of dirents) {
        const name = dirent.name;
        const fullPath = path_1.default.join(currentPath, name);
        const ext = path_1.default.extname(name);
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
        }
        else {
            if (extensions && extensions.length > 0 && !extensions.includes(ext)) {
                continue;
            }
            let sizeBytes = 0;
            try {
                const stat = await promises_1.default.stat(fullPath);
                sizeBytes = stat.size;
            }
            catch {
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
async function readJsonFile(filePath) {
    try {
        const content = await readFile(filePath);
        return JSON.parse(content);
    }
    catch {
        return null;
    }
}
async function writeJsonFile(filePath, data) {
    await writeFile(filePath, JSON.stringify(data, null, 2));
}
//# sourceMappingURL=file-system.js.map