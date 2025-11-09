# Scaling the Calculation Service

This guide explores how to evolve the calculation service to process millions of policy records with predictable latency and resiliency. It focuses on asynchronous job processing, storage optimizations, operational safeguards, and platform-level automation.

## 1. Event-Driven Job Processing
- **Queue layer:** Offload expensive calculation workloads to a dedicated message broker such as RabbitMQ or Apache Kafka. Use topic or routing keys to separate product lines, customer segments, or SLA tiers.
- **Node.js workers:** Implement workers with BullMQ (Redis Streams) or Bull (Redis lists) to consume queue messages. Each payload describes the batch context (jobId, source location, schema version, retry count).
- **Resilience:** Configure dead-letter exchanges/queues for failed jobs, set backoff strategies, and use visibility timeouts to avoid duplicate execution.

## 2. Batch Endpoint Flow (`POST /api/calculate/batch`)
1. **Request:** Clients send a JSON body containing an S3 URL (signed URL) or CSV pointer plus optional metadata (customer id, partition key).
2. **Validation:** API confirms access to the object metadata, enforces schema compatibility, and generates a unique `jobId`.
3. **Enqueue:** The service pushes a message to the queue with `jobId`, source locator, and processing hints. The HTTP response returns `{ jobId }` immediately.
4. **Worker execution:** Workers stream the CSV from S3 (or a shared object store), process records item-by-item with concurrency, and persist interim progress markers.
5. **Result storage:** Results are written to a `calculation_results` table (partitioned by processing date) or exported to a new S3 object / CSV. Job metadata table tracks status, counts, duration, and pointer to the output.

## 3. Data Access Optimizations
- **Connection pooling:** Use `pg.Pool` (or equivalent pooling for the target database) to reuse DB connections efficiently. Size the pool for the worker concurrency and database limits.
- **Partitioning:** Partition result tables by processing date or customer shard to keep indexes small and enable sliding-window retention policies.
- **Batch writes:** Stage calculations in memory and issue batched inserts (e.g., `INSERT ... VALUES (...)` chunks of 500–1000 rows) to reduce round trips. For Postgres use `COPY` for large uploads; for MySQL consider `LOAD DATA INFILE`.

## 4. Worker Scaling & Reliability
- **Horizontal workers:** Run multiple worker pods / processes to increase throughput. Autoscale using Kubernetes HPA or KEDA based on queue depth, CPU, or custom metrics.
- **Idempotency:** Include deterministic idempotency keys (e.g., `jobId + recordId`) to ensure retries do not double-write results. Workers must upsert rows or write to staging tables with unique constraints.
- **Progress tracking:** Persist checkpoints (last processed offset) so resumptions can continue mid-file. Emit heartbeats to detect stuck workers.

## 5. Monitoring & Observability
- **Metrics:** Expose operational metrics via Prometheus (queue depth, processing rate, error counts, latency percentiles). Build Grafana dashboards to visualize throughput and SLO compliance.
- **Tracing:** Instrument the API handler, queue producer, and worker pipeline with OpenTelemetry exporters. Ship traces to Jaeger to observe end-to-end latency and spot bottlenecks.
- **Alerts:** Configure alerting for backlog growth, high retry counts, or slow job completions.

## 6. Cost Optimization Strategies
- Prefer spot instances or preemptible nodes for non-critical worker pools; combine with checkpointing for safe interruption handling.
- Use object storage lifecycle policies to transition archived results to lower-cost tiers.
- Right-size Redis/Kafka clusters and configure auto-scaling to match load patterns. Implement dynamic batch sizing to balance compute vs. I/O costs.

## 7. Future Enhancements
- Introduce API endpoints to poll job status, download results, or trigger replays.
- Add role-based access controls around batch submission and result retrieval.
- Experiment with vectorized or GPU-backed calculation libraries for further throughput gains.
