# Database backup

Most tables can be rebuilt from OSM data. Two schemas cannot, so each gets a backup file of its own:

| Schema    | Content                                              |
| --------- | ---------------------------------------------------- |
| `prisma`  | Everything users and admins enter, regions, accounts |
| `history` | What changed in OSM night by night                   |

[`backupDatabase.ts`](../app/scripts/deploy/backupDatabase.ts) stores the files in a bucket outside of our servers. It runs every night, and in each deploy with pending migrations. If that backup fails, the deploy stops before the migrations.

**Only production stores data.** On staging the same steps run, but the files have the table structure only.

How to run it by hand, find the files and restore them: [databases/backups.md](https://github.com/FixMyBerlin/dev-documentation/blob/main/databases/backups.md) in our internal documentation.
