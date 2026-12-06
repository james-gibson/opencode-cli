Temporary workspace scaffolding recreated after local `.tmp` contents were lost.

This restores the expected directory layout used by tests, task-management helpers,
session/context scratch space, and generated artifacts. The original runtime data is
not recoverable from git because `.tmp` was untracked.
