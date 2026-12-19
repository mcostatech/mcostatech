export type OrderStatus =
  | "recebido" | "em_diagnostico" | "aguardando_aprovacao" | "orcamento_aprovado"
  | "em_manutencao" | "aguardando_pecas" | "em_testes_finais" | "pronto_para_retirada"
  | "entregue" | "orcamento_recusado" | "cancelado";

export type QuoteDecision = "aprovado" | "recusado";
export type PaymentMethod = "pix" | "debito" | "credito";
export type RequestKind = "cancelamento" | "arrependimento" | "garantia";
export type RequestStatus = "recebida" | "em_atendimento" | "concluida";
export type BackupStatus = "pendente" | "realizado" | "parcial" | "impossivel" | "nao_aplicavel" | "exclusao_pendente" | "excluido";
type CommercialPayload = Record<string, string | string[] | number | boolean | null>;

export type CommercialSettings = {
  quoteDays: number; pickupDays: number; backupDays: number; warrantyDays: number;
  providerReady: boolean; storageDailyCents: number; storageFreeDays: number;
  policyVersion: number | null; storageActive: boolean; storageEffectiveOn: string | null; storageTermsId: string | null;
};

export type PickupSummary = {
  noticeOn: string; deadline: string; deliveredOn: string | null; elapsed: number; daysRemaining: number | null;
  policyVersion: number | null; freeDays: number | null; dailyCents: number | null; conditions: string | null;
  chargeStartsOn: string | null; billableDays: number | null; estimatedCents: number | null;
  review: "isenta" | "suspensa" | "revisada" | null; agreedCents: number | null;
};

export type OrderRequest = {
  id: string; kind: RequestKind; status: RequestStatus;
  createdAt: string; customerMessage: string | null; reviewedAt: string | null;
};
export type AdminOrderRequest = OrderRequest & {
  reason: string | null; origin: "portal" | "administrador"; orderStatus: OrderStatus;
  quoteVersion: number | null; executionStarted: boolean; returnTerms: string | null; refundCents: number | null;
};
export type OrderOperations = {
  pickup: PickupSummary | null; retentionDueOn: string | null; warrantyReference: string | null;
  executionStartedAt: string | null; policyVersion: number | null; activePolicyVersion: number | null; requests: AdminOrderRequest[];
};

type Timestamps = { created_at: string; updated_at: string };
type CustomerRelationship<Name extends string> = [{
  foreignKeyName: Name; columns: ["customer_id"]; referencedRelation: "customers"; referencedColumns: ["id"]; isOneToOne: false;
}];

type Table<Row, Insert = never, Update = never, Relationships = []> = {
  Row: Row; Insert: Insert; Update: Update; Relationships: Relationships;
};
type Rpc<Args, Returns> = { Args: Args; Returns: Returns };

export type CustomerInput = { name: string; phone: string; email: string | null; notes: string | null; cpf: string | null };
export type OrderCustomer = { id: string; name: string; phoneHint: string | null };
export type OrderEquipment = Pick<Equipment, "id" | "kind" | "brand" | "model" | "technical_specs">;
export type Customer = CustomerInput & Timestamps & { id: string; archived_at: string | null };
export type EquipmentInput = {
  kind: string; brand: string | null; model: string | null;
  serial_number: string | null; notes: string | null; technical_specs: string | null;
};
export type Equipment = EquipmentInput & Timestamps & { id: string; customer_id: string };
export type Order = Timestamps & {
  id: string; order_number: string; customer_id: string; equipment_id: string; status: OrderStatus;
  reported_problem: string; intake_condition: string | null; accessories: string | null;
  diagnosis: string | null; tests_performed: string | null; internal_notes: string | null;
  public_message: string | null; received_at: string; expected_date: string | null;
  completed_at: string | null; delivered_at: string | null; responsible_id: string;
  public_problem: string | null; public_diagnosis: string | null; public_intake: string | null;
  show_equipment_specs: boolean; show_serial_hint: boolean;
  expected_diagnosis: string | null; diagnosed_on: string | null;
  opening_request: string | null; intake_damage: string | null; intake_notes: string | null;
  execution_started_at: string | null; pickup_notified_on: string | null; pickup_deadline: string | null; returned_on: string | null;
  storage_policy_id: string | null; storage_informed_on: string | null; storage_acceptance_reference: string | null;
  storage_review: PickupSummary["review"]; storage_agreed_cents: number | null;
  backup_status: BackupStatus | null; backup_on: string | null; backup_responsible: string | null;
  backup_notes: string | null; backup_disposed_on: string | null; backup_exception_until: string | null; backup_exception_reason: string | null;
};
export type Quote = {
  id: string; order_id: string; version: number; description: string | null; total_cents: number;
  valid_until: string | null; issued_at: string; created_by: string;
  terms_id: string | null; discount_cents: number;
  commercial: boolean; validity_days: number | null; receipt_on: string | null; receipt_channel: string | null; receipt_reference: string | null;
  receipt_recorded_at: string | null; receipt_recorded_by: string | null; additional_cents: number;
  additional_description: string | null; payment_methods: PaymentMethod[] | null; payment_condition: string | null;
  installments: string | null; warranty_notes: string | null; expected_start: string | null;
  expected_finish: string | null; schedule_notes: string | null;
};
export type QuoteItemInput = {
  kind: "servico" | "peca"; description: string; quantity: number; unit_cents: number;
};
type QuoteItem = QuoteItemInput & { id: string; quote_id: string; position: number; total_cents: number };
type Approval = {
  id: string; quote_id: string; decision: QuoteDecision; channel: string; reference: string;
  decided_at: string; recorded_by: string | null; recorded_at: string;
  origin: "administrador" | "cliente"; quote_version: number; authorized_cents: number; terms_id: string | null;
};
type History = {
  id: number; order_id: string; previous_status: OrderStatus | null; next_status: OrderStatus;
  public_message: string | null; internal_note: string | null; actor_id: string | null; created_at: string;
  origin: "administrador" | "cliente";
};
export type Notice = { title: string; description: string; priority: number };
export type Announcement = Notice & {
  id: string; starts_on: string; ends_on: string; placement: "rastreamento" | "consulta" | "ordem"; active: boolean;
};
type AnnouncementInput = Omit<Announcement, "id">;
export type OperatingHours = { weekday: number; opens_at: string; closes_at: string; active: boolean };
export type CalendarClosure = { id: string; starts_on: string; ends_on: string; reason: string; active: boolean };
type CalendarClosureInput = Omit<CalendarClosure, "id">;
export type Terms = { id: string; version: number; title: string; body: string; published_at: string; published_by: string; contract_ready: boolean };
export type TrackingResult = {
  number: string; status: OrderStatus; receivedAt: string;
  equipment: { type: string; brand: string | null; model: string | null; serialHint: string | null; specs: string | null };
  expectedDate: string | null; expectedDiagnosis: string | null; diagnosedOn: string | null;
  readyAt: string | null; deliveredAt: string | null; message: string | null;
  problem: string | null; diagnosis: string | null; intake: string | null; notices: Notice[];
  timeline: { status: OrderStatus; date: string; message: string | null }[];
  pickup?: PickupSummary | null; warrantyReference?: string | null;
  requests?: OrderRequest[]; requestsAvailable?: boolean;
  quote: {
    version: number; description: string | null; totalCents: number; discountCents: number;
    issuedAt: string; validUntil: string | null; expired: boolean; canDecide: boolean;
    receiptOn?: string | null; awaitingReceipt?: boolean; additionalCents?: number; additionalDescription?: string | null;
    paymentMethods?: PaymentMethod[]; paymentCondition?: string; installments?: string | null; warrantyNotes?: string | null;
    expectedStart?: string | null; expectedFinish?: string | null; scheduleNotes?: string | null;
    terms: { version: number; title: string; body: string } | null;
    approval: { decision: QuoteDecision; date: string; origin: "administrador" | "cliente" } | null;
    items: { kind: "servico" | "peca"; description: string; quantity: number; unitCents: number; totalCents: number }[];
  } | null;
};

type LookupArgs = { p_bucket: string; p_gateway: string };
export type Database = {
  public: {
    Tables: {
      administrators: Table<Timestamps & { id: string; name: string; active: boolean }>;
      customers: Table<Customer, CustomerInput, Partial<CustomerInput & { archived_at: string | null }>>;
      equipment: Table<Equipment, EquipmentInput & { customer_id: string }, Partial<EquipmentInput>, CustomerRelationship<"equipment_customer_id_fkey">>;
      service_orders: Table<Order, never, never, CustomerRelationship<"service_orders_customer_id_fkey">>;
      quotes: Table<Quote>;
      quote_items: Table<QuoteItem>;
      quote_approvals: Table<Approval>;
      order_history: Table<History>;
      service_terms: Table<Terms>;
      announcements: Table<Announcement, AnnouncementInput, AnnouncementInput>;
      operating_hours: Table<OperatingHours, OperatingHours, Partial<OperatingHours>>;
      calendar_closures: Table<CalendarClosure, CalendarClosureInput, Partial<CalendarClosureInput>>;
    };
    Views: Record<never, never>;
    Functions: {
      mct_is_admin: Rpc<Record<never, never>, boolean>;
      mct_find_order_customers: Rpc<{ p_query: string; p_cpf?: string }, OrderCustomer[]>;
      mct_open_order_with_pin: Rpc<{
        p_request: string; p_customer: string | null; p_equipment: string | null;
        p_new_customer: CustomerInput | null; p_new_equipment: EquipmentInput | null;
        p_intake: Record<string, string | null>; p_tracking_digest: string; p_sealed_code: string; p_pin_digest: string; p_accept_duplicate: boolean;
      }, { id: string; pinIssued: boolean }>;
      mct_update_order: Rpc<{
        p_order: string; p_diagnosis: string | null; p_tests: string | null;
        p_notes: string | null; p_expected: string | null; p_public: string | null;
      }, undefined>;
      mct_change_status: Rpc<{ p_order: string; p_status: OrderStatus; p_public: string | null; p_note: string | null }, undefined>;
      mct_decide_quote: Rpc<{
        p_quote: string; p_decision: QuoteDecision; p_channel: string; p_reference: string; p_decided_at: string;
      }, undefined>;
      mct_tracking_admin: Rpc<{ p_order: string }, { sealed: string | null; reference: string; blocked: boolean; expiresAt: string | null;
        codeDigest: string; pinVersion: string | null } | null>;
      mct_reset_tracking_pin: Rpc<{ p_order: string; p_code_digest: string; p_pin_digest: string; p_previous: string | null }, boolean>;
      mct_preserve_tracking: Rpc<{ p_order: string; p_digest: string; p_sealed_code: string }, boolean>;
      mct_block_tracking: Rpc<{ p_order: string; p_reason: string }, boolean>;
      mct_limit_auth: Rpc<LookupArgs, boolean>;
      mct_verify_tracking_pin: Rpc<LookupArgs & { p_code_digest: string; p_pin_digest: string; p_remember: boolean }, { session: string | null; retryAfter: number }>;
      mct_resume_tracking: Rpc<{ p_session: string; p_code: string; p_gateway: string }, boolean>;
      mct_close_tracking: Rpc<{ p_session: string; p_gateway: string }, undefined>;
      mct_portal_snapshot: Rpc<{ p_session: string; p_gateway: string }, TrackingResult | null>;
      mct_preview_order: Rpc<{ p_order: string }, TrackingResult | null>;
      mct_public_notices: Rpc<{ p_area: "consulta" | "ordem" }, Notice[]>;
      mct_rotate_decision: Rpc<{ p_order: string; p_revoke: boolean }, string | null>;
      mct_decide_portal: Rpc<LookupArgs & {
        p_session: string; p_code: string; p_version: number; p_terms_version: number; p_decision: QuoteDecision;
      }, boolean>;
      mct_publish_terms: Rpc<{ p_title: string; p_body: string }, number>;
      mct_update_exposure: Rpc<{
        p_order: string; p_problem: string | null; p_diagnosis: string | null; p_intake: string | null;
        p_specs: boolean; p_serial: boolean; p_expected_diagnosis: string | null; p_diagnosed_on: string | null;
      }, undefined>;
      mct_issue_quote: Rpc<{
        p_order: string; p_description: string | null; p_valid_until: string | null; p_items: QuoteItemInput[];
        p_discount: number; p_terms: string | null;
      }, string>;
      mct_commercial_settings: Rpc<Record<never, never>, CommercialSettings>;
      mct_save_commercial: Rpc<{ p_action: string; p_data: CommercialPayload }, undefined>;
      mct_publish_commercial_terms: Rpc<{ p_title: string; p_body: string; p_approved: boolean; p_storage_approved: boolean }, number>;
      mct_issue_commercial_quote: Rpc<{
        p_order: string; p_description: string | null; p_items: QuoteItemInput[]; p_discount: number; p_details: CommercialPayload;
      }, string>;
      mct_record_quote_receipt: Rpc<{ p_order: string; p_quote: string; p_date: string; p_channel: string; p_reference: string }, string>;
      mct_order_operations: Rpc<{ p_order: string }, OrderOperations | null>;
      mct_update_order_operations: Rpc<{ p_order: string; p_action: string; p_data: CommercialPayload }, undefined>;
      mct_submit_portal_request: Rpc<LookupArgs & { p_session: string; p_submission: string; p_kind: RequestKind; p_reason: string }, string | null>;
      mct_order_queue: Rpc<{
        p_queue: string; p_search: string; p_status: string; p_from: string | null; p_to: string | null;
        p_inverse: boolean; p_offset: number; p_limit: number;
      }, { count: number; items: Pick<Order,"id" | "order_number" | "status" | "received_at">[] }>;
    };
    Enums: { order_status: OrderStatus; quote_decision: QuoteDecision };
    CompositeTypes: Record<never, never>;
  };
};
