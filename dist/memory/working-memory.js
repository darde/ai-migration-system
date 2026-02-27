"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.workingMemory = void 0;
class WorkingMemoryImpl {
    session = null;
    currentStep = null;
    agentOutputs = {};
    store = new Map();
    set(key, value) {
        this.store.set(key, value);
    }
    get(key) {
        return this.store.get(key);
    }
    reset() {
        this.session = null;
        this.currentStep = null;
        this.agentOutputs = {};
        this.store.clear();
    }
}
// Singleton export for use throughout a migration run
exports.workingMemory = new WorkingMemoryImpl();
//# sourceMappingURL=working-memory.js.map