(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-EVENT-ID u101)
(define-constant ERR-INVALID-RECIPIENT u102)
(define-constant ERR-INVALID-METADATA u103)
(define-constant ERR-INVALID-PERKS u104)
(define-constant ERR-INVALID-PRICE u105)
(define-constant ERR-PASS-ALREADY-EXISTS u106)
(define-constant ERR-PASS-NOT-FOUND u107)
(define-constant ERR-INVALID-TIMESTAMP u108)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u109)
(define-constant ERR-INVALID-TIER u110)
(define-constant ERR-INVALID-EXPIRY u111)
(define-constant ERR-UPDATE-NOT-ALLOWED u112)
(define-constant ERR-INVALID-UPDATE-PARAM u113)
(define-constant ERR-MAX-PASSES-EXCEEDED u114)
(define-constant ERR-INVALID-PASS-TYPE u115)
(define-constant ERR-INVALID-ROYALTY-RATE u116)
(define-constant ERR-INVALID-LOCATION u117)
(define-constant ERR-INVALID-DATE u118)
(define-constant ERR-INVALID-STATUS u119)
(define-constant ERR-INVALID-OWNER u120)
(define-constant ERR-TRANSFER-NOT-ALLOWED u121)
(define-constant ERR-BURN-NOT-ALLOWED u122)
(define-constant ERR-METADATA-ALREADY-SET u123)
(define-constant ERR-INVALID-ROYALTY-RECEIVER u124)
(define-constant ERR-INVALID-MAX-SUPPLY u125)

(define-data-var next-pass-id uint u1)
(define-data-var max-passes uint u10000)
(define-data-var mint-fee uint u500)
(define-data-var authority-contract (optional principal) none)
(define-data-var royalty-rate uint u5)
(define-data-var royalty-receiver principal tx-sender)

(define-non-fungible-token yoga-pass uint)

(define-map pass-metadata
  uint
  {
    event-id: uint,
    owner: principal,
    metadata: (string-utf8 256),
    perks: (string-utf8 512),
    price: uint,
    tier: (string-utf8 50),
    expiry: uint,
    timestamp: uint,
    pass-type: (string-utf8 50),
    location: (string-utf8 100),
    date: (string-utf8 20),
    status: bool
  }
)

(define-map passes-by-event
  uint
  (list 100 uint)
)

(define-map pass-updates
  uint
  {
    update-metadata: (string-utf8 256),
    update-perks: (string-utf8 512),
    update-price: uint,
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-pass (id uint))
  (map-get? pass-metadata id)
)

(define-read-only (get-pass-owner (id uint))
  (nft-get-owner? yoga-pass id)
)

(define-read-only (get-pass-updates (id uint))
  (map-get? pass-updates id)
)

(define-read-only (get-passes-for-event (event-id uint))
  (map-get? passes-by-event event-id)
)

(define-private (validate-event-id (event-id uint))
  (if (> event-id u0)
      (ok true)
      (err ERR-INVALID-EVENT-ID))
)

(define-private (validate-recipient (recipient principal))
  (if (not (is-eq recipient 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-INVALID-RECIPIENT))
)

(define-private (validate-metadata (metadata (string-utf8 256)))
  (if (and (> (len metadata) u0) (<= (len metadata) u256))
      (ok true)
      (err ERR-INVALID-METADATA))
)

(define-private (validate-perks (perks (string-utf8 512)))
  (if (<= (len perks) u512)
      (ok true)
      (err ERR-INVALID-PERKS))
)

(define-private (validate-price (price uint))
  (if (> price u0)
      (ok true)
      (err ERR-INVALID-PRICE))
)

(define-private (validate-tier (tier (string-utf8 50)))
  (if (or (is-eq tier "standard") (is-eq tier "vip") (is-eq tier "premium"))
      (ok true)
      (err ERR-INVALID-TIER))
)

(define-private (validate-expiry (expiry uint))
  (if (> expiry block-height)
      (ok true)
      (err ERR-INVALID-EXPIRY))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-pass-type (type (string-utf8 50)))
  (if (or (is-eq type "single") (is-eq type "group") (is-eq type "virtual"))
      (ok true)
      (err ERR-INVALID-PASS-TYPE))
)

(define-private (validate-royalty-rate (rate uint))
  (if (<= rate u10)
      (ok true)
      (err ERR-INVALID-ROYALTY-RATE))
)

(define-private (validate-location (loc (string-utf8 100)))
  (if (and (> (len loc) u0) (<= (len loc) u100))
      (ok true)
      (err ERR-INVALID-LOCATION))
)

(define-private (validate-date (date (string-utf8 20)))
  (if (and (> (len date) u0) (<= (len date) u20))
      (ok true)
      (err ERR-INVALID-DATE))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-recipient contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-passes (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID-MAX-SUPPLY))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set max-passes new-max)
    (ok true)
  )
)

(define-public (set-mint-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set mint-fee new-fee)
    (ok true)
  )
)

(define-public (set-royalty-rate (new-rate uint))
  (begin
    (try! (validate-royalty-rate new-rate))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set royalty-rate new-rate)
    (ok true)
  )
)

(define-public (set-royalty-receiver (new-receiver principal))
  (begin
    (try! (validate-recipient new-receiver))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set royalty-receiver new-receiver)
    (ok true)
  )
)

(define-public (mint-pass
  (event-id uint)
  (recipient principal)
  (metadata (string-utf8 256))
  (perks (string-utf8 512))
  (price uint)
  (tier (string-utf8 50))
  (expiry uint)
  (pass-type (string-utf8 50))
  (location (string-utf8 100))
  (date (string-utf8 20))
)
  (let (
        (pass-id (var-get next-pass-id))
        (current-max (var-get max-passes))
        (authority (var-get authority-contract))
        (event-passes (default-to (list) (map-get? passes-by-event event-id)))
      )
    (asserts! (< pass-id current-max) (err ERR-MAX-PASSES-EXCEEDED))
    (try! (validate-event-id event-id))
    (try! (validate-recipient recipient))
    (try! (validate-metadata metadata))
    (try! (validate-perks perks))
    (try! (validate-price price))
    (try! (validate-tier tier))
    (try! (validate-expiry expiry))
    (try! (validate-pass-type pass-type))
    (try! (validate-location location))
    (try! (validate-date date))
    (let ((authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-VERIFIED))))
      (try! (stx-transfer? (var-get mint-fee) tx-sender authority-recipient))
    )
    (try! (nft-mint? yoga-pass pass-id recipient))
    (map-set pass-metadata pass-id
      {
        event-id: event-id,
        owner: recipient,
        metadata: metadata,
        perks: perks,
        price: price,
        tier: tier,
        expiry: expiry,
        timestamp: block-height,
        pass-type: pass-type,
        location: location,
        date: date,
        status: true
      }
    )
    (map-set passes-by-event event-id (append event-passes pass-id))
    (var-set next-pass-id (+ pass-id u1))
    (print { event: "pass-minted", id: pass-id })
    (ok pass-id)
  )
)

(define-public (transfer-pass (pass-id uint) (recipient principal))
  (let ((owner (unwrap! (nft-get-owner? yoga-pass pass-id) (err ERR-PASS-NOT-FOUND)))
        (meta (unwrap! (map-get? pass-metadata pass-id) (err ERR-PASS-NOT-FOUND)))
        (royalty-amount (/ (* (get price meta) (var-get royalty-rate)) u100)))
    (asserts! (is-eq tx-sender owner) (err ERR-NOT-AUTHORIZED))
    (try! (validate-recipient recipient))
    (try! (nft-transfer? yoga-pass pass-id owner recipient))
    (try! (stx-transfer? royalty-amount owner (var-get royalty-receiver)))
    (map-set pass-metadata pass-id
      (merge meta { owner: recipient, timestamp: block-height })
    )
    (print { event: "pass-transferred", id: pass-id, new-owner: recipient })
    (ok true)
  )
)

(define-public (burn-pass (pass-id uint))
  (let ((owner (unwrap! (nft-get-owner? yoga-pass pass-id) (err ERR-PASS-NOT-FOUND)))
        (meta (unwrap! (map-get? pass-metadata pass-id) (err ERR-PASS-NOT-FOUND)))
        (event-id (get event-id meta))
        (event-passes (unwrap! (map-get? passes-by-event event-id) (err ERR-PASS-NOT-FOUND))))
    (asserts! (is-eq tx-sender owner) (err ERR-NOT-AUTHORIZED))
    (try! (nft-burn? yoga-pass pass-id owner))
    (map-set pass-metadata pass-id
      (merge meta { status: false, owner: tx-sender })
    )
    (map-set passes-by-event event-id (filter (lambda (id) (not (is-eq id pass-id))) event-passes))
    (print { event: "pass-burned", id: pass-id })
    (ok true)
  )
)

(define-public (update-pass
  (pass-id uint)
  (update-metadata (string-utf8 256))
  (update-perks (string-utf8 512))
  (update-price uint)
)
  (let ((meta (map-get? pass-metadata pass-id)))
    (match meta
      m
        (begin
          (asserts! (is-eq (get owner m) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-metadata update-metadata))
          (try! (validate-perks update-perks))
          (try! (validate-price update-price))
          (map-set pass-metadata pass-id
            (merge m
              {
                metadata: update-metadata,
                perks: update-perks,
                price: update-price,
                timestamp: block-height
              }
            )
          )
          (map-set pass-updates pass-id
            {
              update-metadata: update-metadata,
              update-perks: update-perks,
              update-price: update-price,
              update-timestamp: block-height,
              updater: tx-sender
            }
          )
          (print { event: "pass-updated", id: pass-id })
          (ok true)
        )
      (err ERR-PASS-NOT-FOUND)
    )
  )
)

(define-public (get-pass-count)
  (ok (var-get next-pass-id))
)