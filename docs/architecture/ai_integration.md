# AI-Native Architecture — Integration Layer

> Diseño de la capa de integración AI para el ERP multi-tenant Bolivia.
> Extiende la arquitectura existente sin modificar los patrones core (ALS, DLQ, BigInt).

---

## 1. AI Capability Map — Prioridades

### Prioridad Alta (MVP)

| Capability | Descripción | Impacto de Negocio | Dependencias |
|------------|-------------|-------------------|--------------|
| **OCR Pipeline** | Digitalización facturas y receipts | Reducción manual drástica | OCR Provider |
| **RAG Knowledge Base** | Base de conocimiento por tenant | Auto-respuesta a consultas frecuentes | Vector DB, Chunking |
| **NL Querying** | "Show my sales from last month" | Acceso democratizado a datos | RAG + Intent Parser |
| **AI Copilots (Sales)** | Asistente de ventascontext-aware | Acelera cierre de deals | RAG |

### Prioridad Media (Fase 2)

| Capability | Descripción | Impacto de Negocio | Dependencias |
|------------|-------------|-------------------|--------------|
| **Anomaly Detection** | Transacciones inusuales, fraude | Seguridad financiera | Event log, ML Model |
| **Predictive Systems** | Demand forecast, cash flow | Planificación | Historical data |
| **AI Copilots (Accounting)** | Asistente contable | Reduced errors | RAG + Tax rules |
| **Smart Routing** | Documentos → categorías | Automatización approvals | OCR + Classifier |

### Prioridad Baja (Fase 3)

| Capability | Descripción | Impacto de Negocio | Dependencias |
|------------|-------------|-------------------|--------------|
| **AI-Generated Content** | Reports, emails, contracts | Productivity | LLM |
| **Predictive Churn** | Lead scoring, churn risk | Retention | CRM data |
| **AI Copilots (Inventory)** | Asistente de stock | Optimización inventarios | RAG + Forecast |

---

## 2. AI Provider Abstraction Layer

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    AI Gateway Service                       │
│  ┌─────────────────────────────────────────────────────┐   │
│  │            AI Provider Abstraction                   │   │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌────────┐  │   │
│  │  │ OpenAI  │  │Anthropic│  │Local LLM│  │Ollama  │  │   │
│  │  │ GPT-4   │  │ Claude  │  │ Mixtral │  │ 70B    │  │   │
│  │  └────┬────┘  └────┬────┘  └────┬────┘  └───┬────┘  │   │
│  └───────┼───────────┼───────────┼─────────────┼───────┘   │
│          └───────────┴───────────┴─────────────┘          │
│                         │                                   │
│  ┌──────────────────────┴──────────────────────────┐       │
│  │              Prompt Registry                     │       │
│  │  - Versioning (v1, v2...)                       │       │
│  │  - Tenant isolation (prompts per tenant)       │       │
│  │  - A/B testing support                          │       │
│  └────────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────────┘
```

### Provider Interface

```typescript
// libs/ai/src/interfaces/provider.interface.ts

export enum AIProvider {
  OPENAI = 'openai',
  ANTHROPIC = 'anthropic',
  OLLAMA = 'ollama',
  LOCAL = 'local',
}

export enum ModelCapability {
  CHAT = 'chat',
  EMBEDDING = 'embedding',
  VISION = 'vision',
  FUNCTION_CALLING = 'function_calling',
}

export interface ModelConfig {
  provider: AIProvider;
  model: string;
  temperature: number;
  maxTokens: number;
  capabilities: ModelCapability[];
  costPerToken: { input: number; output: number }; // en USD
}

export interface AIRequest {
  provider: AIProvider;
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  functions?: FunctionDefinition[];
  tenantId: string;
  metadata?: Record<string, unknown>;
}

export interface AIResponse {
  content: string;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
  model: string;
  latencyMs: number;
}

export interface IAIProvider {
  chat(request: AIRequest): Promise<AIResponse>;
  embed(text: string, tenantId: string): Promise<number[]>;
  listModels(): Promise<ModelConfig[]>;
}
```

### Tenant Cost Allocation

```typescript
// libs/ai/src/services/cost-tracker.service.ts

interface TenantAICost {
  tenantId: string;
  month: string; // YYYY-MM
  inputTokens: number;
  outputTokens: number;
  estimatedCostUSD: number;
  requestsByModel: Record<string, number>;
}

@Injectable()
class CostTrackerService {
  async recordUsage(tenantId: string, request: AIRequest, response: AIResponse): Promise<void> {
    const month = format(new Date(), 'yyyy-MM');
    const cost = this.calculateCost(request.provider, response.usage);
    
    await this.prisma.aiUsageLog.create({
      data: {
        tenantId,
        month,
        inputTokens: response.usage.promptTokens,
        outputTokens: response.usage.completionTokens,
        estimatedCostUSD: cost,
        model: request.model,
        provider: request.provider,
      },
    });
  }

  async getTenantCost(tenantId: string, month: string): Promise<TenantAICost> {
    return this.prisma.aiUsageLog.groupBy({
      by: ['model', 'provider'],
      where: { tenantId, month },
      _sum: { inputTokens: true, outputTokens: true, estimatedCostUSD: true },
    });
  }
}
```

---

## 3. RAG Architecture

### Vector Database Choice

**Chosen**: **Qdrant** (self-hosted) or **Pinecone** (managed)

| Vector DB | Ventajas | Desventajas | Selección |
|-----------|----------|-------------|-----------|
| Qdrant | Self-hosted,Rust performance,Filtering nativo | Infra management | **Producción** |
| Pinecone | Managed,sin ops,geo-replication | Costo mensual,vendor lock-in | **Startups/SMEs** |
| Weaviate | Hybrid search, GraphQL API | Más complejo | Premium |
| pgvector | Existing PostgreSQL | Performance limitado | **Desarrollo** |

### Chunking Strategy

```typescript
// libs/rag/src/chunking/recursive-chunker.ts

export interface ChunkConfig {
  chunkSize: number;        // caracteres
  chunkOverlap: number;     // caracteres de overlap
  separators: string[];     // separadores jerárquicos
  minChunkLength: number;  // mínimo caracteres por chunk
  maxChunkLength: number;  // máximo caracteres por chunk
}

export const DEFAULT_CHUNK_CONFIG: ChunkConfig = {
  chunkSize: 1000,
  chunkOverlap: 200,
  separators: ['\n\n', '\n', '. ', ' ', ''],
  minChunkLength: 100,
  maxChunkLength: 1500,
};

export interface ChunkResult {
  chunks: Chunk[];
  metadata: ChunkingMetadata;
}

export interface Chunk {
  id: string;
  content: string;
  startChar: number;
  endChar: number;
  metadata: {
    documentId: string;
    tenantId: string;
    documentType: DocumentType; // INVOICE, CONTRACT, RECEIPT, MANUAL
    language: 'es' | 'quechua' | 'en';
    createdAt: Date;
  };
}

// Estrategia por tipo de documento
export const DOCUMENT_CHUNK_CONFIGS: Record<DocumentType, ChunkConfig> = {
  INVOICE: { chunkSize: 800, chunkOverlap: 100, ... },  // Documentos estructurados
  CONTRACT: { chunkSize: 1500, chunkOverlap: 300, ... }, // Texto largo con secciones
  RECEIPT: { chunkSize: 500, chunkOverlap: 50, ... },    // Documentos cortos
  MANUAL: { chunkSize: 1200, chunkOverlap: 250, ... },    // Manuales de usuario
  EMAIL: { chunkSize: 600, chunkOverlap: 100, ... },     // Communications
};
```

### Multi-Language Support (Spanish + Quechua)

```typescript
// libs/rag/src/embeddings/multilingual-embedder.ts

// Modelos que soportan español + quechua + inglés
const EMBEDDING_MODELS = {
  openai: 'text-embedding-3-large',     // 3072 dims, español excelente
  anthropic: 'claude-embedding-v2',       // 1024 dims
  ollama: 'nomic-embed-text',           // 768 dims, buena performance
  local: 'mxbai-embed-large',            // 1024 dims, open source
};

// Para Quechua específicamente, usar modelo con mejor coverage
// Mixtral o similar fine-tuned para languages indigenous
```

### RAG Pipeline

```
┌─────────────────────────────────────────────────────────────────────┐
│                      RAG Pipeline                                    │
│                                                                      │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐       │
│  │ Document │───▶│  Parse   │───▶│  Chunk   │───▶│ Embed   │       │
│  │ Ingestion│    │ (PDF/OCR)│    │          │    │ (Vector)│       │
│  └──────────┘    └──────────┘    └──────────┘    └────┬────┘       │
│                                                        │            │
│                                                        ▼            │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │                     Vector Store                          │      │
│  │  tenant_id + document_type + language (compound filter)  │      │
│  └──────────────────────────────────────────────────────────┘      │
│                                                        │            │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐      │
│  │  Query   │───▶│ Retrieve │───▶│  Rerank  │───▶│  Synth.  │      │
│  │ (NL)     │    │ Top-K    │    │ (cross)  │    │ (LLM)    │      │
│  └──────────┘    └──────────┘    └──────────┘    └──────────┘      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 4. AI Integration Points with Existing Engines

### Event-Driven AI Triggers

```typescript
// backend/src/modules/ai/events/ai-event-handlers.ts

// Domain events que disparan AI pipelines
@EventHandler(SaleCompleted)
class SaleAIHandler {
  async handle(event: SaleCompleted) {
    // 1. Analizar patterns de venta para forecast
    await this.aiService.analyzeSalePattern(event);

    // 2. Detectar anomalías (precio fuera de rango, cantidad extraña)
    await this.anomalyService.checkSale(event);

    // 3. Si es upsell candidate → trigger Sales Copilot
    if (this.salesCopilot.shouldSuggest(event)) {
      await this.copilotService.notify(event.customerId, 'UPSELL', event);
    }
  }
}

@EventHandler(InvoiceReceived)
class InvoiceAIHandler {
  async handle(event: InvoiceReceived) {
    // OCR pipeline para digitalizar invoice de proveedor
    await this.ocrService.processDocument({
      type: 'PURCHASE_INVOICE',
      content: event.pdfUrl,
      tenantId: event.tenantId,
    });
  }
}

@EventHandler(InventoryMovementCreated)
class InventoryAIHandler {
  async handle(event: InventoryMovementCreated) {
    // Detectar anomalías de stock
    await this.anomalyService.checkStockLevel(event);

    // Update demand forecast
    await this.forecastService.updateDemandSignal(event);
  }
}
```

### AI Workflow Orchestration

```typescript
// backend/src/modules/ai/workflows/document-workflow.ts

@Injectable()
class DocumentWorkflowService {
  
  async processInboundDocument(dto: ProcessDocumentDto): Promise<WorkflowResult> {
    // Step 1: OCR + Classification
    const ocrResult = await this.ocrService.extract({
      documentUrl: dto.url,
      language: dto.language ?? 'es',
    });

    // Step 2: Classify document type
    const classification = await this.classifierService.classify({
      content: ocrResult.text,
      tenantId: dto.tenantId,
    });

    // Step 3: Route based on classification
    switch (classification.type) {
      case 'PURCHASE_INVOICE':
        return this.routeToPurchaseFlow(classification, ocrResult);
      case 'SALE_INVOICE':
        return this.routeToSalesFlow(classification, ocrResult);
      case 'RECEIPT':
        return this.routeToReceiptFlow(classification, ocrResult);
      case 'CONTRACT':
        return this.routeToContractFlow(classification, ocrResult);
      default:
        return { status: 'NEEDS_HUMAN_REVIEW', classification };
    }
  }

  async routeToPurchaseFlow(classification: Classification, ocr: OCRResult) {
    // Auto-match con purchase order si existe
    const poMatch = await this.matchService.findPurchaseOrder({
      supplierNit: ocr.extractedFields.nit,
      amount: ocr.extractedFields.total,
      date: ocr.extractedFields.date,
      tenantId: classification.tenantId,
    });

    if (poMatch.confidence > 0.9) {
      // Auto-approve para workflow de aprobación
      await this.approvalService.autoApprove({
        documentId: classification.documentId,
        rule: 'PO_MATCH_HIGH_CONFIDENCE',
        confidence: poMatch.confidence,
      });
    }

    // Generar notification a aprobador designado
    await this.notificationService.send({
      type: 'DOCUMENT_PENDING_APPROVAL',
      recipientId: classification.assignedApproverId,
      metadata: { documentId: classification.documentId },
    });
  }
}
```

---

## 5. Copilot Architecture

### Domain-Specific Assistants

```
┌─────────────────────────────────────────────────────────────────────┐
│                         AI Copilot Layer                             │
│                                                                      │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌────────────┐  │
│  │  Sales AI   │  │ Accounting  │  │ Inventory  │  │  Admin AI  │  │
│  │   Copilot   │  │   Copilot   │  │   Copilot   │  │            │  │
│  ├─────────────┤  ├─────────────┤  ├─────────────┤  ├────────────┤  │
│  │ Lead scoring│  │ Entry assist│  │ Stock adv.  │  │ User guide │  │
│  │ Next action │  │ Tax explain  │  │ Reorder pt  │  │ Config help│  │
│  │ Price reco  │  │ Report gen  │  │ Transfer    │  │ RBAC help  │  │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └─────┬──────┘  │
│         │               │               │               │          │
│         └───────────────┴───────────────┴───────────────┘          │
│                              │                                       │
│                    ┌────────┴────────┐                              │
│                    │   RAG Knowledge  │                              │
│                    │   (per tenant)   │                              │
│                    └──────────────────┘                              │
└─────────────────────────────────────────────────────────────────────┘
```

### Copilot Implementation

```typescript
// libs/copilot/src/sales-copilot.service.ts

@Injectable()
class SalesCopilotService {
  async getRecommendations(context: SalesContext): Promise<CopilotRecommendation[]> {
    const tenantKnowledge = await this.ragService.query({
      query: `sales best practices for ${context.productCategory}`,
      tenantId: context.tenantId,
      filters: { documentType: 'SALES_PLAYBOOK' },
    });

    const customerHistory = await this.getCustomerHistory(context.customerId);

    // Generar recommendations basadas en contexto
    const prompt = this.promptRegistry.get('sales-recommendations', context.tenantId);
    const response = await this.aiGateway.chat({
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: buildContextMessage(context, customerHistory, tenantKnowledge) },
      ],
      temperature: 0.7,
      tenantId: context.tenantId,
    });

    return this.parseRecommendations(response.content);
  }

  async suggestNextActions(saleId: string): Promise<ActionSuggestion[]> {
    const sale = await this.saleRepository.findById(saleId);
    const customer = await this.customerRepo.findById(sale.customerId);
    
    // Analizar stale deals, pricing, inventory
    const suggestions = await Promise.all([
      this.analyzePricingRecommendation(sale, customer),
      this.analyzeInventoryConstraint(sale),
      this.analyzeCustomerLifetimeValue(sale, customer),
    ]);

    return suggestions.filter(s => s.confidence > 0.7);
  }
}
```

---

## 6. OCR Pipeline

### Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        OCR Pipeline                                   │
│                                                                      │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐         │
│  │  Input   │───▶│ Preproc  │───▶│   OCR    │───▶│ Postproc │         │
│  │ (PDF/Img)│    │(cleanup) │    │ (Provider)│   │(validate)│         │
│  └──────────┘    └──────────┘    └──────────┘    └────┬─────┘         │
│                                                        │              │
│                                                        ▼              │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                    Field Extraction                          │    │
│  │  NIT, fecha, monto, productos, impuestos                     │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                           │                                          │
│                           ▼                                          │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │              Document Classification                         │    │
│  │  INVOICE | RECEIPT | CONTRACT | OTHER                       │    │
│  └─────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────┘
```

### Supported Languages

```typescript
// libs/ocr/src/interfaces/ocr-provider.interface.ts

export enum OCRLanguage {
  SPANISH = 'es',
  QUECHUA = 'qu',
  ENGLISH = 'en',
  MIXED = 'mixed',  // Para documentos con múltiples idiomas
}

export interface OCRConfig {
  provider: 'aws' | 'google' | 'azure' | 'local';
  language: OCRLanguage;
  confidenceThreshold: number; // 0.0 - 1.0
  extractFields: FieldConfig[];
}

export interface FieldConfig {
  name: string;        // nit, fecha, total, etc.
  type: 'string' | 'number' | 'date' | 'bigint';
  required: boolean;
  validation?: {
    format?: RegExp;
    min?: number;
    max?: number;
  };
}
```

### Multi-language Support

Para documentos en Quechua o mixtos (español/quechua):

```typescript
async extractFromQuechuaDocument(imageUrl: string): Promise<ExtractedFields> {
  // Paso 1: Preprocesar imagen (deskew, denoise)
  const preprocessed = await this.preprocessor.process(imageUrl, 'quechua');

  // Paso 2: OCR con modelo entrenado para Quechua
  const raw = await this.ocrProvider.extract(preprocessed, {
    language: 'qu',
    confidenceThreshold: 0.6, // Lower threshold for Quechua
  });

  // Paso 3: Post-procesar con correcciones de Quechua
  const corrected = await this.quechuaCorrector.correct(raw.text);

  // Paso 4: Extraer campos已知
  return this.fieldExtractor.extract(corrected, INVOICE_FIELD_CONFIG);
}
```

---

## 7. Natural Language Querying

### Intent Recognition + SQL Generation

```typescript
// libs/nlp/src/query/interpreter.service.ts

interface NLQueryRequest {
  query: string;           // "Show my sales from last month"
  tenantId: string;
  userId: string;
  context?: {
    currentModule?: string;
    dateRange?: DateRange;
  };
}

interface NLQueryResponse {
  intent: RecognizedIntent;
  sql?: string;            // Generated SQL
  chartType?: 'table' | 'bar' | 'line' | 'pie';
  results?: unknown[];
  explanation: string;     // "Mostré las ventas del último mes"
  confidence: number;
}

@Injectable()
class NLQueryService {
  async interpret(request: NLQueryRequest): Promise<NLQueryResponse> {
    // Step 1: Intent recognition
    const intent = await this.intentRecognizer.recognize({
      query: request.query,
      tenantId: request.tenantId,
    });

    // Step 2: Entity extraction (dates, amounts, product names)
    const entities = await this.entityExtractor.extract(request.query);

    // Step 3: Generate SQL based on intent + entities
    const sql = await this.sqlGenerator.generate({
      intent,
      entities,
      tenantId: request.tenantId,
      userPermissions: await this.getUserPermissions(request.userId),
    });

    // Step 4: Validate generated SQL (security check)
    const validatedSql = await this.sqlValidator.validate(sql, request.tenantId);

    // Step 5: Execute and format
    const results = await this.queryExecutor.execute(validatedSql);

    return {
      intent,
      sql: validatedSql,
      results,
      explanation: this.generateExplanation(intent, entities),
      confidence: intent.confidence,
    };
  }
}

// Intent patterns para ERP
const INTENT_PATTERNS = {
  sales_last_month: {
    patterns: ['ventas del mes pasado', 'last month sales', 'mis ventas del mes'],
    entity_extractors: [dateExtractor],
    sql_template: 'SELECT * FROM sale_journal_entries WHERE tenant_id = ? AND date >= ? AND date <= ?',
  },
  overdue_invoices: {
    patterns: ['facturas vencidas', 'overdue invoices', 'cuentas por cobrar'],
    entity_extractors: [],
    sql_template: 'SELECT * FROM sale_journal_entries WHERE tenant_id = ? AND due_date < NOW() AND status = ?',
  },
  inventory_low: {
    patterns: ['stock bajo', 'inventario bajo', 'productos sin stock'],
    entity_extractors: [warehouseExtractor],
    sql_template: 'SELECT * FROM stock_levels WHERE tenant_id = ? AND quantity < reorder_point',
  },
};
```

---

## 8. Anomaly Detection

### Detection Patterns

```typescript
// libs/anomaly/src/services/transaction-anomaly-detector.ts

interface AnomalyRule {
  id: string;
  type: 'PRICE_DEVIATION' | 'UNUSUAL_QUANTITY' | 'DUPLICATE_INVOICE' | 'CASH_FLOW_SPIKE';
  threshold: number;
  action: 'ALERT' | 'BLOCK' | 'REVIEW';
}

@Injectable()
class TransactionAnomalyDetector {
  private rules: AnomalyRule[] = [
    { id: 'price-20pc', type: 'PRICE_DEVIATION', threshold: 0.20, action: 'ALERT' },
    { id: 'qty-10x', type: 'UNUSUAL_QUANTITY', threshold: 10, action: 'REVIEW' },
    { id: 'dup-invoice', type: 'DUPLICATE_INVOICE', threshold: 0.95, action: 'BLOCK' },
    { id: 'cash-50pc', type: 'CASH_FLOW_SPIKE', threshold: 0.50, action: 'ALERT' },
  ];

  async checkTransaction(tx: TransactionData): Promise<AnomalyAlert[]> {
    const alerts: AnomalyAlert[] = [];

    // Rule 1: Price deviation from product average
    const priceCheck = await this.checkPriceDeviation(tx);
    if (priceCheck.isAnomaly) alerts.push(priceCheck);

    // Rule 2: Unusual quantity
    const quantityCheck = await this.checkQuantityAnomaly(tx);
    if (quantityCheck.isAnomaly) alerts.push(quantityCheck);

    // Rule 3: Duplicate detection
    const duplicateCheck = await this.checkDuplicateInvoice(tx);
    if (duplicateCheck.isAnomaly) alerts.push(duplicateCheck);

    // Rule 4: Cash flow anomaly (if cash transaction)
    if (tx.type === 'CASH_IN' || tx.type === 'CASH_OUT') {
      const cashCheck = await this.checkCashFlowAnomaly(tx);
      if (cashCheck.isAnomaly) alerts.push(cashCheck);
    }

    return alerts;
  }

  private async checkPriceDeviation(tx: TransactionData): Promise<AnomalyAlert> {
    const productAvgPrice = await this.getProductAveragePrice(tx.productId, tx.tenantId);
    const deviation = Math.abs(tx.unitPrice - productAvgPrice) / productAvgPrice;
    
    return {
      ruleId: 'price-20pc',
      isAnomaly: deviation > 0.20,
      severity: deviation > 0.40 ? 'HIGH' : 'MEDIUM',
      details: { expected: productAvgPrice, actual: tx.unitPrice, deviation: deviation * 100 },
    };
  }
}
```

---

## 9. Cost Model

### AI Cost Allocation per Tenant

```typescript
// libs/ai/src/services/cost-model.service.ts

interface TenantCostModel {
  tenantId: string;
  plan: 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
  includedTokens: number;        // por mes
  overageRatePerToken: number;   // USD por token
  includedRequests: number;      // requests por mes
  features: AIAccessLevel;
}

interface AIAccessLevel {
  ocrPagesPerMonth: number;
  nlQueriesPerMonth: number;
  copilotEnabled: boolean;
  anomalyDetection: boolean;
  customModels: boolean;
}

const COST_MODELS: Record<string, TenantCostModel> = {
  STARTER: {
    plan: 'STARTER',
    includedTokens: 100_000,
    overageRatePerToken: 0.00001,
    includedRequests: 500,
    features: { ocrPagesPerMonth: 50, nlQueriesPerMonth: 20, copilotEnabled: false, anomalyDetection: false, customModels: false },
  },
  PROFESSIONAL: {
    plan: 'PROFESSIONAL',
    includedTokens: 500_000,
    overageRatePerToken: 0.000008,
    includedRequests: 2000,
    features: { ocrPagesPerMonth: 200, nlQueriesPerMonth: 100, copilotEnabled: true, anomalyDetection: true, customModels: false },
  },
  ENTERPRISE: {
    plan: 'ENTERPRISE',
    includedTokens: 2_000_000,
    overageRatePerToken: 0.000005,
    includedRequests: -1, // unlimited
    features: { ocrPagesPerMonth: -1, nlQueriesPerMonth: -1, copilotEnabled: true, anomalyDetection: true, customModels: true },
  },
};

// Estimación de costos mensuales por capability
const CAPABILITY_COST_ESTIMATES = {
  OCR: { // Por página
    aws_textract: 0.0015,
    google_cloud_vision: 0.0016,
    local_tesseract: 0.0001, // Solo compute
  },
  NL_QUERY: { // Por query (500-2000 tokens)
    gpt4o: 0.005,   // ~500 tokens input + output
    claude3: 0.004,
    local_mixtral: 0.0001,
  },
  EMBEDDING: { // Por 1K tokens
    text_embedding_3_large: 0.00013,
    nomic_embed: 0.0000, // Local
  },
  COPILOT: { // Por conversation (~10k tokens)
    gpt4o: 0.10,
    claude3: 0.08,
  },
};
```

---

## 10. Prompt Versioning & Management

```typescript
// libs/ai/src/prompts/prompt-registry.ts

interface PromptVersion {
  version: string;          // 'v1', 'v2'
  template: string;          // Template con {{variables}}
  variables: string[];      // ['tenantId', 'dateRange']
  systemPrompt: string;
  temperature: number;
  model: string;
  createdAt: Date;
  isActive: boolean;
}

interface TenantPromptOverride {
  tenantId: string;
  promptKey: string;        // 'sales-copilot-recommendations'
  overrideTemplate?: string;
  isActive: boolean;
}

@Injectable()
class PromptRegistryService {
  private prompts = new Map<string, PromptVersion[]>();
  private tenantOverrides = new Map<string, TenantPromptOverride[]>();

  getPrompt(key: string, tenantId: string, version?: string): string {
    // 1. Check tenant override first
    const override = this.getTenantOverride(key, tenantId);
    if (override?.overrideTemplate) {
      return override.overrideTemplate;
    }

    // 2. Get version (default latest)
    const versions = this.prompts.get(key) ?? [];
    const targetVersion = version ?? versions.find(v => v.isActive)?.version;
    const prompt = versions.find(v => v.version === targetVersion);

    return prompt?.template ?? this.getDefaultPrompt(key);
  }

  async deployNewVersion(key: string, version: PromptVersion): Promise<void> {
    const existing = this.prompts.get(key) ?? [];
    // Deactivate current
    existing.forEach(v => v.isActive = false);
    // Add new version
    existing.push(version);
    this.prompts.set(key, existing);

    // Log for audit
    await this.auditLog.info({
      action: 'PROMPT_DEPLOYED',
      promptKey: key,
      version: version.version,
      tenantId: version.tenantId ?? 'GLOBAL',
    });
  }
}
```

---

## 11. LLM Observability

```typescript
// libs/ai/src/observability/llm-logger.service.ts

interface LLMCallLog {
  id: string;
  timestamp: Date;
  tenantId: string;
  provider: AIProvider;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  costUSD: number;
  success: boolean;
  errorMessage?: string;
  metadata: {
    endpoint: string;
    userId: string;
    feature: string;        // 'nl_query', 'copilot', 'ocr'
    cacheHit?: boolean;
  };
}

@Injectable()
class LLM observabilityService {
  // Log every AI call for debugging y cost allocation
  async logCall(log: LLMCallLog): Promise<void> {
    await this.prisma.aiCallLog.create({ data: log });
  }

  // Dashboard metrics
  async getTenantMetrics(tenantId: string, from: Date, to: Date): Promise<Metrics> {
    const logs = await this.prisma.aiCallLog.groupBy({
      by: ['feature'],
      where: { tenantId, timestamp: { gte: from, lte: to } },
      _sum: { totalTokens: true, costUSD: true },
      _count: true,
    });

    return {
      totalCalls: logs.reduce((sum, l) => sum + l._count, 0),
      totalTokens: logs.reduce((sum, l) => sum + (l._sum.totalTokens ?? 0), 0),
      totalCost: logs.reduce((sum, l) => sum + (l._sum.costUSD ?? 0), 0),
      byFeature: logs,
    };
  }
}
```

---

## 12. Implementation Roadmap

### Fase 0: Foundation (Semanas 1-4)

```
AI Gateway + Provider Abstraction
├── AI Provider interface (OpenAI, Anthropic, Ollama)
├── Basic cost tracking por tenant
├── Prompt registry con versioning
└── LLM observability básico

Entregables:
- libs/ai/
- ai-gateway.service.ts
- cost-tracker.service.ts
```

### Fase 1: RAG + NL Querying (Semanas 5-10)

```
RAG Pipeline + Natural Language Querying
├── Vector DB setup (Qdrant o Pinecone)
├── Document ingestion pipeline
├── Chunking strategies por document type
├── Embedding service (OpenAI embeddings)
├── Intent recognition + SQL generation
└── NL Query interface

Entregables:
- libs/rag/
- libs/nlp/
- RAG queries funcional
```

### Fase 2: OCR + Document AI (Semanas 11-16)

```
OCR Pipeline + Document Classification
├── OCR provider integration (AWS/Google)
├── Field extraction para facturas
├── Document classifier
├── Multi-language support (ES, QU)
└── Document workflow orchestration

Entregables:
- libs/ocr/
- Inbound document processing
- Auto-classification de facturas
```

### Fase 3: Copilots + Anomaly Detection (Semanas 17-24)

```
AI Copilots + Anomaly Detection
├── Sales Copilot
├── Accounting Copilot
├── Anomaly detection engine
├── Alert generation + notifications
└── Dashboard de alertas

Entregables:
- libs/copilot/
- Sales AI recommendations
- Transaction anomaly detection
```

### Fase 4: Predictive + Advanced (Semanas 25-36)

```
Predictive Systems + AI Content Generation
├── Demand forecasting
├── Cash flow prediction
├── Report generation AI
├── Contract template generation
└── Fine-tuning pipelines

Entregables:
- libs/forecast/
- libs/content/
- ML models entrenados
```

---

## 13. New AD — AI Integration Layer

```
┌──────────────────────────────────────────────────────────────────┐
│                    AD-10: AI Integration Architecture             │
├──────────────────────────────────────────────────────────────────┤
│ Decisión | Gateway + Provider Abstraction + RAG + NL Querying     │
│ Descartado | Direct coupling a OpenAI en cada servicio            │
│ Fecha | 2026-05-10                                               │
│ Proyecto | Gentleman.Dots ERP — AI Layer                        │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│ Contexto:                                                        │
│ El ERP necesita AI capabilities sin crear vendor lock-in.       │
│ Los costos deben ser trackeables por tenant.                      │
│                                                                  │
│ Análisis:                                                        │
│                                                                  │
│ Opción A: AI Service centralizado (Elegido)                      │
│ - Gateway único para todos los providers                        │
│ - Prompts versionados y overridables por tenant                  │
│ - Cost tracking automático                                       │
│ - Observabilidad centralizada                                    │
│                                                                  │
│ Opción B: AI en cada módulo (Descartado)                         │
│ - Duplicación de lógica de providers                             │
│ - Inconsistencia en tracking                                     │
│ - Hard to manage prompts                                         │
│                                                                  │
│ Decisión: AI Service centralizado con Provider Abstraction       │
│                                                                  │
│ Justificación:                                                   │
│ 1. Vendor abstraction: podemos cambiar de OpenAI a Anthropic   │
│    sin modificar servicios                                        │
│ 2. Cost allocation precisa por tenant                            │
│ 3. Prompt versioning permite A/B testing y rollbacks            │
│ 4. Tenant-specific overrides para personalización                │
│                                                                  │
│ Consecuencias:                                                   │
│ - Nuevo módulo `libs/ai/` con abstracción de providers          │
│ - Cada capability (RAG, OCR, Copilot) consume via AI Gateway      │
│ - Prisma necesita tabla `ai_usage_log` para tracking            │
│ - Prompts se almacenan en DB (no filesystem) para flexibilidad  │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

---

## 14. Schema Additions (Prisma)

```prisma
// AI-related models para multi-tenant tracking

model ai_usage_log {
  id              String   @id @default(uuid())
  tenantId        String   @map("tenant_id")
  month           String   // YYYY-MM format
  provider        String   // openai, anthropic, etc.
  model           String
  feature         String   // nl_query, copilot, ocr, etc.
  inputTokens     Int      @map("input_tokens")
  outputTokens    Int      @map("output_tokens")
  totalTokens     Int      @map("total_tokens")
  estimatedCostUsd Decimal @map("estimated_cost_usd")
  userId          String?  @map("user_id")
  createdAt       DateTime @default(now()) @map("created_at")

  @@index([tenantId, month], name: "idx_ai_usage_tenant_month")
  @@index([feature, createdAt], name: "idx_ai_usage_feature_date")
  @@map("ai_usage_logs")
}

model ai_prompt {
  id            String   @id @default(uuid())
  key           String   // 'sales-recommendations', 'nl-query', etc.
  version       String   // 'v1', 'v2'
  template      String   @db.Text
  systemPrompt  String?  @map("system_prompt") @db.Text
  temperature   Float    @default(0.7)
  model          String
  isActive      Boolean  @default(false) @map("is_active")
  tenantId      String?  @map("tenant_id")  // NULL = global
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  @@unique([key, version, tenantId], name: "uq_prompt_key_version_tenant")
  @@index([key, isActive], name: "idx_ai_prompt_key_active")
  @@map("ai_prompts")
}

model ai_vector_chunk {
  id           String   @id @default(uuid())
  tenantId     String   @map("tenant_id")
  documentId   String   @map("document_id")
  documentType String   @map("document_type") // INVOICE, CONTRACT, RECEIPT, MANUAL
  content      String   @db.Text
  embedding    Float[]  // Vector de números
  language     String   @default("es")
  createdAt    DateTime @default(now()) @map("created_at")

  @@index([tenantId, documentType], name: "idx_vector_tenant_doc_type")
  @@index([tenantId, language], name: "idx_vector_tenant_language")
  @@map("ai_vector_chunks")
}

model ai_anomaly_alert {
  id          String   @id @default(uuid())
  tenantId    String   @map("tenant_id")
  type        String   // PRICE_DEVIATION, DUPLICATE_INVOICE, etc.
  severity    String   // LOW, MEDIUM, HIGH, CRITICAL
  details     Json     // { expected, actual, deviation }
  entityType  String   @map("entity_type") // SALE, PURCHASE, PAYMENT
  entityId    String   @map("entity_id")
  status      String   @default("OPEN") // OPEN, REVIEWED, DISMISSED
  createdBy   String?  @map("created_by")
  reviewedBy  String?  @map("reviewed_by")
  reviewedAt  DateTime? @map("reviewed_at")
  createdAt   DateTime @default(now()) @map("created_at")

  @@index([tenantId, status], name: "idx_anomaly_tenant_status")
  @@index([tenantId, type, createdAt], name: "idx_anomaly_type_date")
  @@map("ai_anomaly_alerts")
}
```

---

## Summary

| Componente | Tecnología | Notas |
|------------|------------|-------|
| AI Gateway | NestJS Service | Abstraction de OpenAI/Anthropic/Ollama |
| Vector DB | Qdrant (prod) / pgvector (dev) | Chunking por document type |
| RAG | Custom pipeline | Multi-language (ES, QU) |
| OCR | AWS Textract / Google Vision | Facturas, receipts |
| NL Query | Intent parser + SQL gen | ERP domain knowledge |
| Copilots | Domain-specific | Sales, Accounting, Inventory |
| Anomaly | Rule-based + ML | Transaction patterns |
| Cost Tracking | Per-tenant | Token usage + costs |
| Observability | Centralized logging | Every AI call logged |

---

*Documento generado para revisión arquitectónica — 2026-05-10*