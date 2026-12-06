# Coding conventions for `/topics`

- Each folder specified in the `topics` list in [`run-5-process.sh`](../run-5-process.sh) is a run task
- Each folder has one `/processing/topics/<topic>/<topic>.lua` file, unless the topic is SQL-only: then it has only a `<topic>.sql` file, runs no osm2pgsql pass and has no tables to diff
- Each folder may have one `/processing/topics/<topic>/<topic>.sql` file

See also ["Processing: Run changes only"](../README.md#processing-run-changes-only)
