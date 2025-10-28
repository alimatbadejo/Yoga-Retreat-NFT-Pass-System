(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-EVENT-ID u101)
(define-constant ERR-INVALID-NAME u102)
(define-constant ERR-INVALID-LOCATION u103)
(define-constant ERR-INVALID-DATE u104)
(define-constant ERR-INVALID-CAPACITY u105)
(define-constant ERR-INVALID-PRICE u106)
(define-constant ERR-EVENT-ALREADY-EXISTS u107)
(define-constant ERR-EVENT-NOT-FOUND u108)
(define-constant ERR-INVALID-START u109)
(define-constant ERR-INVALID-END u110)
(define-constant ERR-INVALID-STATUS u111)
(define-constant ERR-UPDATE-NOT-ALLOWED u112)
(define-constant ERR-INVALID-UPDATE-PARAM u113)
(define-constant ERR-MAX-EVENTS-EXCEEDED u114)
(define-constant ERR-INVALID-CATEGORY u115)
(define-constant ERR-INVALID-ROYALTY u116)
(define-constant ERR-INVALID-ORGANIZER u117)
(define-constant ERR-INVALID-DESCRIPTION u118)
(define-constant ERR-INVALID-IMAGE u119)
(define-constant ERR-INVALID-TAGS u120)

(define-data-var next-event-id uint u1)
(define-data-var max-events uint u1000)
(define-data-var creation-fee uint u1000)
(define-data-var authority-contract (optional principal) none)

(define-map events
  uint
  {
    name: (string-utf8 100),
    location: (string-utf8 100),
    date: (string-utf8 20),
    start-block: uint,
    end-block: uint,
    capacity: uint,
    price: uint,
    organizer: principal,
    category: (string-utf8 50),
    royalty-rate: uint,
    description: (string-utf8 512),
    image-url: (string-utf8 256),
    tags: (list 20 (string-utf8 50)),
    status: bool,
    timestamp: uint
  }
)

(define-map events-by-organizer
  principal
  (list 100 uint)
)

(define-map event-updates
  uint
  {
    update-name: (string-utf8 100),
    update-location: (string-utf8 100),
    update-date: (string-utf8 20),
    update-capacity: uint,
    update-price: uint,
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-event (id uint))
  (map-get? events id)
)

(define-read-only (get-events-by-organizer (organizer principal))
  (map-get? events-by-organizer organizer)
)

(define-read-only (get-event-updates (id uint))
  (map-get? event-updates id)
)

(define-private (validate-name (name (string-utf8 100)))
  (if (and (> (len name) u0) (<= (len name) u100))
      (ok true)
      (err ERR-INVALID-NAME))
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

(define-private (validate-capacity (capacity uint))
  (if (and (> capacity u0) (<= capacity u1000))
      (ok true)
      (err ERR-INVALID-CAPACITY))
)

(define-private (validate-price (price uint))
  (if (>= price u0)
      (ok true)
      (err ERR-INVALID-PRICE))
)

(define-private (validate-start (start uint))
  (if (> start block-height)
      (ok true)
      (err ERR-INVALID-START))
)

(define-private (validate-end (end uint) (start uint))
  (if (> end start)
      (ok true)
      (err ERR-INVALID-END))
)

(define-private (validate-category (cat (string-utf8 50)))
  (if (or (is-eq cat "wellness") (is-eq cat "adventure") (is-eq cat "meditation") (is-eq cat "fitness"))
      (ok true)
      (err ERR-INVALID-CATEGORY))
)

(define-private (validate-royalty (rate uint))
  (if (<= rate u10)
      (ok true)
      (err ERR-INVALID-ROYALTY))
)

(define-private (validate-description (desc (string-utf8 512)))
  (if (<= (len desc) u512)
      (ok true)
      (err ERR-INVALID-DESCRIPTION))
)

(define-private (validate-image (url (string-utf8 256)))
  (if (<= (len url) u256)
      (ok true)
      (err ERR-INVALID-IMAGE))
)

(define-private (validate-tags (tags (list 20 (string-utf8 50))))
  (if (<= (len tags) u20)
      (ok true)
      (err ERR-INVALID-TAGS))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (asserts! (not (is-eq contract-principal 'SP000000000000000000002Q6VF78)) (err ERR-INVALID-ORGANIZER))
    (asserts! (is-none (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-events (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set max-events new-max)
    (ok true)
  )
)

(define-public (set-creation-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set creation-fee new-fee)
    (ok true)
  )
)

(define-public (create-event
  (name (string-utf8 100))
  (location (string-utf8 100))
  (date (string-utf8 20))
  (start-block uint)
  (end-block uint)
  (capacity uint)
  (price uint)
  (category (string-utf8 50))
  (royalty-rate uint)
  (description (string-utf8 512))
  (image-url (string-utf8 256))
  (tags (list 20 (string-utf8 50)))
)
  (let (
        (event-id (var-get next-event-id))
        (current-max (var-get max-events))
        (authority (var-get authority-contract))
        (organizer-events (default-to (list) (map-get? events-by-organizer tx-sender)))
      )
    (asserts! (< event-id current-max) (err ERR-MAX-EVENTS-EXCEEDED))
    (try! (validate-name name))
    (try! (validate-location location))
    (try! (validate-date date))
    (try! (validate-capacity capacity))
    (try! (validate-price price))
    (try! (validate-start start-block))
    (try! (validate-end end-block start-block))
    (try! (validate-category category))
    (try! (validate-royalty royalty-rate))
    (try! (validate-description description))
    (try! (validate-image image-url))
    (try! (validate-tags tags))
    (let ((authority-recipient (unwrap! authority (err ERR-NOT-AUTHORIZED))))
      (try! (stx-transfer? (var-get creation-fee) tx-sender authority-recipient))
    )
    (map-set events event-id
      {
        name: name,
        location: location,
        date: date,
        start-block: start-block,
        end-block: end-block,
        capacity: capacity,
        price: price,
        organizer: tx-sender,
        category: category,
        royalty-rate: royalty-rate,
        description: description,
        image-url: image-url,
        tags: tags,
        status: true,
        timestamp: block-height
      }
    )
    (map-set events-by-organizer tx-sender (append organizer-events event-id))
    (var-set next-event-id (+ event-id u1))
    (print { event: "event-created", id: event-id })
    (ok event-id)
  )
)

(define-public (update-event
  (event-id uint)
  (update-name (string-utf8 100))
  (update-location (string-utf8 100))
  (update-date (string-utf8 20))
  (update-capacity uint)
  (update-price uint)
)
  (let ((event (map-get? events event-id)))
    (match event
      e
        (begin
          (asserts! (is-eq (get organizer e) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-name update-name))
          (try! (validate-location update-location))
          (try! (validate-date update-date))
          (try! (validate-capacity update-capacity))
          (try! (validate-price update-price))
          (map-set events event-id
            (merge e
              {
                name: update-name,
                location: update-location,
                date: update-date,
                capacity: update-capacity,
                price: update-price,
                timestamp: block-height
              }
            )
          )
          (map-set event-updates event-id
            {
              update-name: update-name,
              update-location: update-location,
              update-date: update-date,
              update-capacity: update-capacity,
              update-price: update-price,
              update-timestamp: block-height,
              updater: tx-sender
            }
          )
          (print { event: "event-updated", id: event-id })
          (ok true)
        )
      (err ERR-EVENT-NOT-FOUND)
    )
  )
)

(define-public (cancel-event (event-id uint))
  (let ((event (map-get? events event-id)))
    (match event
      e
        (begin
          (asserts! (is-eq (get organizer e) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (> block-height (get start-block e)) (err ERR-UPDATE-NOT-ALLOWED))
          (map-set events event-id
            (merge e { status: false, timestamp: block-height })
          )
          (print { event: "event-canceled", id: event-id })
          (ok true)
        )
      (err ERR-EVENT-NOT-FOUND)
    )
  )
)

(define-public (get-event-count)
  (ok (var-get next-event-id))
)