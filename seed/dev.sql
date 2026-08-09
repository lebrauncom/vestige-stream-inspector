-- =============================================================================
-- SEED DATA - Sample events for testing the stream-inspector TUI spike.
-- Loaded only by spikes/stream-inspector/docker-compose.yml, NOT by the main
-- dev workflow (dev/docker-compose.yml mounts only init.sql files).
-- URIDs use Crockford Base32: 0123456789ABCDEFGHJKMNPQRSTVWXYZ (no I, R, O, U)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Insert streams
-- -----------------------------------------------------------------------------
INSERT INTO eventstore.streams (stream_id, current_version) VALUES
  ('01HX7K3M8NGKX9QRPFT5V8AWEZ', 7),   -- Alice's user account
  ('01HX8A1B2CDEF3GH0J4KRMN0PQ', 3),   -- Bob's user account
  ('01HX9B1C2DEFG3H0JK4RMN0PR0', 12),  -- Order #1001
  ('01HX9C1D2EFGH3JJKR4MN0PQS0', 2),   -- Cart session
  ('01HX9D1E2FGH03JKRM4N0PQRT0', 5);   -- Payment attempt

-- -----------------------------------------------------------------------------
-- Stream 1: Alice's user account (7 events)
-- -----------------------------------------------------------------------------
INSERT INTO eventstore.events (event_id, event_type, event_version, stream_id, stream_version, actor_id, causation_id, correlation_id, data, created_at) VALUES
  ('01HX7K3M8NGKX9QRPFT5V8AWEY', 'UserRegistered', 1, '01HX7K3M8NGKX9QRPFT5V8AWEZ', 1,
   'system', '01HX7K3M8NGKX9QRPFT5V8AWEY', '01HX7K3M8NGKX9QRPFT5V8AWEY',
   '{"email": "alice@example.com", "name": "Alice Chen", "plan": "starter"}',
   '2026-01-06T09:30:00.123Z'),

  ('01HX7K4N9PHRYA0SQGW6W9BXFZ', 'EmailVerified', 1, '01HX7K3M8NGKX9QRPFT5V8AWEZ', 2,
   '01HX7K3M8NGKX9QRPFT5V8AWEZ', '01HX7K3M8NGKX9QRPFT5V8AWEY', '01HX7K3M8NGKX9QRPFT5V8AWEY',
   '{"verified_at": "2026-01-06T09:35:00.000Z", "verification_method": "email_link"}',
   '2026-01-06T09:35:00.456Z'),

  ('01HX7K5P0Q0MZB1RHVW7X0CYGA', 'ProfileUpdated', 2, '01HX7K3M8NGKX9QRPFT5V8AWEZ', 3,
   '01HX7K3M8NGKX9QRPFT5V8AWEZ', '01HX7K5P0Q0MZB1RHVW7X0CYGA', '01HX7K5P0Q0MZB1RHVW7X0CYGA',
   '{"changes": {"avatar_url": "https://cdn.example.com/avatars/alice.jpg", "bio": "Software engineer passionate about event sourcing", "timezone": "America/Los_Angeles"}}',
   '2026-01-06T10:15:00.789Z'),

  ('01HX7K6Q1RJNAC2S0WX8Y1DZHB', 'PlanUpgraded', 1, '01HX7K3M8NGKX9QRPFT5V8AWEZ', 4,
   '01HX7K3M8NGKX9QRPFT5V8AWEZ', '01HX7K6Q1RJNAC2S0WX8Y1DZHB', '01HX7K6Q1RJNAC2S0WX8Y1DZHB',
   '{"from_plan": "starter", "to_plan": "professional", "billing_cycle": "annual", "amount_cents": 14900, "currency": "USD"}',
   '2026-01-07T14:00:01.234Z'),

  ('01HX7K7R2SKPBD3TJXY9Z2EA0C', 'ApiKeyGenerated', 1, '01HX7K3M8NGKX9QRPFT5V8AWEZ', 5,
   '01HX7K3M8NGKX9QRPFT5V8AWEZ', '01HX7K6Q1RJNAC2S0WX8Y1DZHB', '01HX7K6Q1RJNAC2S0WX8Y1DZHB',
   '{"key_prefix": "sk_live_abc", "key_name": "Production API Key", "permissions": ["read", "write"], "expires_at": null}',
   '2026-01-07T14:30:00.567Z'),

  ('01HX7K8S3TRQCE4WKYZ0A3FBJD', 'WebhookConfigured', 1, '01HX7K3M8NGKX9QRPFT5V8AWEZ', 6,
   '01HX7K3M8NGKX9QRPFT5V8AWEZ', '01HX7K8S3TRQCE4WKYZ0A3FBJD', '01HX7K8S3TRQCE4WKYZ0A3FBJD',
   '{"webhook_url": "https://app.example.com/webhooks/events", "events_subscribed": ["order.created", "order.completed", "payment.received"], "secret_configured": true}',
   '2026-01-08T09:00:00.890Z'),

  ('01HX7K9T4WMRDF5VRZA1B4GCKE', 'SessionStarted', 1, '01HX7K3M8NGKX9QRPFT5V8AWEZ', 7,
   '01HX7K3M8NGKX9QRPFT5V8AWEZ', '01HX7K9T4WMRDF5VRZA1B4GCKE', '01HX7K9T4WMRDF5VRZA1B4GCKE',
   '{"session_id": "sess_01HX7K9T4W", "ip_address": "192.168.1.100", "user_agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "device_type": "desktop"}',
   '2026-01-10T08:00:00.123Z');

-- -----------------------------------------------------------------------------
-- Stream 2: Bob's user account (3 events)
-- -----------------------------------------------------------------------------
INSERT INTO eventstore.events (event_id, event_type, event_version, stream_id, stream_version, actor_id, causation_id, correlation_id, data, created_at) VALUES
  ('01HX8A1B2CDEF3GH0J4KRMN0PP', 'UserRegistered', 1, '01HX8A1B2CDEF3GH0J4KRMN0PQ', 1,
   'system', '01HX8A1B2CDEF3GH0J4KRMN0PP', '01HX8A1B2CDEF3GH0J4KRMN0PP',
   '{"email": "bob@example.com", "name": "Bob Martinez", "plan": "starter"}',
   '2026-01-09T14:00:00.100Z'),

  ('01HX8A2C3DEFG4H0JK5RMN0PQR', 'EmailVerified', 1, '01HX8A1B2CDEF3GH0J4KRMN0PQ', 2,
   '01HX8A1B2CDEF3GH0J4KRMN0PQ', '01HX8A1B2CDEF3GH0J4KRMN0PP', '01HX8A1B2CDEF3GH0J4KRMN0PP',
   '{"verified_at": "2026-01-09T14:05:00.000Z", "verification_method": "email_link"}',
   '2026-01-09T14:05:00.200Z'),

  ('01HX8A3D4EFGH5JJKR6MN0PQRS', 'ProfileUpdated', 2, '01HX8A1B2CDEF3GH0J4KRMN0PQ', 3,
   '01HX8A1B2CDEF3GH0J4KRMN0PQ', '01HX8A3D4EFGH5JJKR6MN0PQRS', '01HX8A3D4EFGH5JJKR6MN0PQRS',
   '{"changes": {"timezone": "America/New_York"}}',
   '2026-01-09T14:10:00.300Z');

-- -----------------------------------------------------------------------------
-- Stream 3: Order #1001 (12 events)
-- -----------------------------------------------------------------------------
INSERT INTO eventstore.events (event_id, event_type, event_version, stream_id, stream_version, actor_id, causation_id, correlation_id, data, created_at) VALUES
  ('01HX9B1C2DEFG3H0JK4RMN0PQ0', 'OrderCreated', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 1,
   '01HX7K3M8NGKX9QRPFT5V8AWEZ', '01HX9B1C2DEFG3H0JK4RMN0PQ0', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"customer_id": "01HX7K3M8NGKX9QRPFT5V8AWEZ", "items": [{"sku": "WIDGET-001", "quantity": 2, "price_cents": 1999}, {"sku": "GADGET-002", "quantity": 1, "price_cents": 4999}], "total_cents": 8997}',
   '2026-01-08T10:00:00.050Z'),

  ('01HX9B2D3EFGH4JJKR5MN0PQRS', 'PaymentInitiated', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 2,
   'payment-service', '01HX9B1C2DEFG3H0JK4RMN0PQ0', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"payment_method": "card", "amount_cents": 8997, "currency": "USD"}',
   '2026-01-08T10:00:01.100Z'),

  ('01HX9B3E4FGH05JKRM6N0PQRST', 'PaymentAuthorized', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 3,
   'payment-service', '01HX9B2D3EFGH4JJKR5MN0PQRS', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"authorization_code": "AUTH_789XYZ", "processor": "stripe"}',
   '2026-01-08T10:00:02.550Z'),

  ('01HX9B4F5GH0J6KRMN70PQRSTW', 'OrderConfirmed', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 4,
   'order-service', '01HX9B3E4FGH05JKRM6N0PQRST', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"confirmation_number": "ORD-1001-CONF", "estimated_delivery": "2026-01-12"}',
   '2026-01-08T10:00:03.050Z'),

  ('01HX9B5G6H0JK7RMN08PQRSTWV', 'InventoryReserved', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 5,
   'inventory-service', '01HX9B4F5GH0J6KRMN70PQRSTW', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"reservations": [{"sku": "WIDGET-001", "quantity": 2, "warehouse": "WH-EAST"}, {"sku": "GADGET-002", "quantity": 1, "warehouse": "WH-EAST"}]}',
   '2026-01-08T10:00:04.100Z'),

  ('01HX9B6H70JKR8MN0P9QRSTWVX', 'ShipmentCreated', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 6,
   'fulfillment-service', '01HX9B5G6H0JK7RMN08PQRSTWV', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"shipment_id": "SHIP-1001-A", "carrier": "FedEx", "tracking_number": "123456789012"}',
   '2026-01-09T08:00:00.200Z'),

  ('01HX9B708JKRM9N0PQ0RSTWVXY', 'ShipmentPickedUp', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 7,
   'carrier-webhook', '01HX9B6H70JKR8MN0P9QRSTWVX', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"pickup_time": "2026-01-09T14:30:00.000Z", "driver_id": "DRV-456"}',
   '2026-01-09T14:30:00.500Z'),

  ('01HX9B8J9KRMN00PQR1STWVXYZ', 'ShipmentInTransit', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 8,
   'carrier-webhook', '01HX9B708JKRM9N0PQ0RSTWVXY', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"location": "Memphis, TN", "status": "in_transit"}',
   '2026-01-10T02:00:00.100Z'),

  ('01HX9B9K0RMN01PQRS2TWVXYZA', 'ShipmentOutForDelivery', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 9,
   'carrier-webhook', '01HX9B8J9KRMN00PQR1STWVXYZ', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"estimated_delivery_window": "2026-01-10T10:00:00.000Z/2026-01-10T14:00:00.000Z"}',
   '2026-01-10T08:00:00.050Z'),

  ('01HX9BA1RMN0P2QRST3WVXYZAB', 'ShipmentDelivered', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 10,
   'carrier-webhook', '01HX9B9K0RMN01PQRS2TWVXYZA', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"delivered_at": "2026-01-10T11:23:00.000Z", "signed_by": "A. Chen", "proof_of_delivery_url": "https://cdn.example.com/pod/123456789012.jpg"}',
   '2026-01-10T11:23:00.100Z'),

  ('01HX9BB2MN0PQ3RSTW4VXYZABC', 'PaymentCaptured', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 11,
   'payment-service', '01HX9BA1RMN0P2QRST3WVXYZAB', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"amount_cents": 8997, "capture_id": "CAP_ABC123"}',
   '2026-01-10T11:25:00.200Z'),

  ('01HX9BC3N0PQR4STWV5XYZABCD', 'OrderCompleted', 1, '01HX9B1C2DEFG3H0JK4RMN0PR0', 12,
   'order-service', '01HX9BB2MN0PQ3RSTW4VXYZABC', '01HX9B1C2DEFG3H0JK4RMN0PQ0',
   '{"completed_at": "2026-01-10T11:25:00.000Z", "final_status": "delivered"}',
   '2026-01-10T11:25:01.050Z');

-- -----------------------------------------------------------------------------
-- Stream 4: Cart session (2 events - abandoned)
-- -----------------------------------------------------------------------------
INSERT INTO eventstore.events (event_id, event_type, event_version, stream_id, stream_version, actor_id, causation_id, correlation_id, data, created_at) VALUES
  ('01HX9C1D2EFGH3JJKR4MN0PQRR', 'CartCreated', 1, '01HX9C1D2EFGH3JJKR4MN0PQS0', 1,
   'anonymous', '01HX9C1D2EFGH3JJKR4MN0PQRR', '01HX9C1D2EFGH3JJKR4MN0PQRR',
   '{"session_id": "sess_anon_123", "items": []}',
   '2026-01-10T09:00:00.050Z'),

  ('01HX9C2E3FGH04JKRM5N0PQRST', 'ItemAddedToCart', 1, '01HX9C1D2EFGH3JJKR4MN0PQS0', 2,
   'anonymous', '01HX9C1D2EFGH3JJKR4MN0PQRR', '01HX9C1D2EFGH3JJKR4MN0PQRR',
   '{"sku": "WIDGET-001", "quantity": 1, "price_cents": 1999}',
   '2026-01-10T09:02:00.100Z');

-- -----------------------------------------------------------------------------
-- Stream 5: Payment attempt (5 events - includes retry)
-- -----------------------------------------------------------------------------
INSERT INTO eventstore.events (event_id, event_type, event_version, stream_id, stream_version, actor_id, causation_id, correlation_id, data, created_at) VALUES
  ('01HX9D1E2FGH03JKRM4N0PQRSS', 'PaymentAttemptStarted', 1, '01HX9D1E2FGH03JKRM4N0PQRT0', 1,
   'payment-service', '01HX9D1E2FGH03JKRM4N0PQRSS', '01HX9D1E2FGH03JKRM4N0PQRSS',
   '{"order_id": "01HX9B1C2DEFG3H0JK4RMN0PR0", "amount_cents": 8997, "method": "card"}',
   '2026-01-08T10:00:01.050Z'),

  ('01HX9D2F3GH0J4KRMN5N0PQRST', 'PaymentAttemptFailed', 1, '01HX9D1E2FGH03JKRM4N0PQRT0', 2,
   'payment-processor', '01HX9D1E2FGH03JKRM4N0PQRSS', '01HX9D1E2FGH03JKRM4N0PQRSS',
   '{"error_code": "card_declined", "error_message": "Insufficient funds", "retry_eligible": true}',
   '2026-01-08T10:00:01.850Z'),

  ('01HX9D3G4H0JK5RMN06PQRSTWV', 'PaymentRetryScheduled', 1, '01HX9D1E2FGH03JKRM4N0PQRT0', 3,
   'payment-service', '01HX9D2F3GH0J4KRMN5N0PQRST', '01HX9D1E2FGH03JKRM4N0PQRSS',
   '{"retry_at": "2026-01-08T10:00:05.000Z", "attempt_number": 2}',
   '2026-01-08T10:00:02.100Z'),

  ('01HX9D4H50JKR6MN0P7QRSTWVX', 'PaymentAttemptStarted', 1, '01HX9D1E2FGH03JKRM4N0PQRT0', 4,
   'payment-service', '01HX9D3G4H0JK5RMN06PQRSTWV', '01HX9D1E2FGH03JKRM4N0PQRSS',
   '{"order_id": "01HX9B1C2DEFG3H0JK4RMN0PR0", "amount_cents": 8997, "method": "card", "attempt_number": 2}',
   '2026-01-08T10:00:05.050Z'),

  ('01HX9D506JKRM7N0PQ8RSTWVXY', 'PaymentAttemptSucceeded', 1, '01HX9D1E2FGH03JKRM4N0PQRT0', 5,
   'payment-processor', '01HX9D4H50JKR6MN0P7QRSTWVX', '01HX9D1E2FGH03JKRM4N0PQRSS',
   '{"authorization_code": "AUTH_789XYZ", "processor_response": "approved"}',
   '2026-01-08T10:00:05.550Z');
