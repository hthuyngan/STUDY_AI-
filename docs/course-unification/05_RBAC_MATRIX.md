# RBAC matrix (target; verify actual role claims/policies)

| Action | Teacher | Student/learner | Content Manager | Admin |
|---|---:|---:|---:|---:|
| Create/edit own draft course and content | Yes | No | No (unless separately assigned) | No |
| Submit own course for review | Yes | No | No | No |
| Review, approve or reject course | No | No | Yes, auditable | No |
| Browse published catalog | Yes | Yes | Yes | Yes |
| Enroll/purchase course | As learner if supported by policy | Yes | As learner if supported by policy | No implicit bypass |
| Read learning content | Only entitled courses | Only entitled courses | No implicit learner entitlement | No implicit bypass |
| Manage platform users/roles | No | No | No | Yes |
| Read financial audit/settlement tools | Own permitted summaries only | Own wallet/orders only | No by default | Least-privilege operational role only |

Every row must be enforced in service/API, not only hidden in UI. Define dual-role behavior, impersonation, appeals, reviewer self-review prevention, audit retention and permission migration. Existing role names and policies must be confirmed from source before implementation.
