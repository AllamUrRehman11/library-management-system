// Command pattern. Issue, return and renew are commands. Each one does its work, and can be undone.
// Every command is recorded in the audit log, and the most recent one can be undone (a mistaken return).
// The history lives in one shared object (Singleton), so the desk can undo the last action in this tab.

/** Base shape: execute() does the work and returns a memento; undo(memento) restores the old state. */
export class Command {
  constructor(label) {
    this.label = label;
  }
  execute() {
    throw new Error('execute() must be written by the command');
  }
  undo() {
    throw new Error('undo() must be written by the command');
  }
  /** False when undoing would leave data inconsistent. Commands override this. */
  canUndo() {
    return true;
  }
}

class CommandHistory {
  constructor(limit = 20) {
    this.limit = limit;
    this.done = []; // newest last
  }

  /** Runs a command and remembers it. Returns the command's result. */
  run(command) {
    const result = command.execute();
    this.done.push(command);
    if (this.done.length > this.limit) this.done.shift();
    return result;
  }

  /** Label of the command that undo() would reverse, or null. */
  peek() {
    return this.done.length ? this.done[this.done.length - 1].label : null;
  }

  /**
   * Reverses the most recent command. Returns its label, or null when there is nothing to undo.
   * @returns {{label:string}|null|false} false when the command cannot be undone any more.
   */
  undoLast() {
    const command = this.done[this.done.length - 1];
    if (!command) return null;
    if (!command.canUndo()) return false;
    this.done.pop();
    command.undo();
    return { label: command.label };
  }
}

// Singleton (Design Patterns slide 1): one undo history for the whole app.
export const commandHistory = new CommandHistory();
