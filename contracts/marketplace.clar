(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-LISTING-ID u101)
(define-constant ERR-INVALID-PASS-ID u102)
(define-constant ERR-INVALID-PRICE u103)
(define-constant ERR-LISTING-NOT-FOUND u104)
(define-constant ERR-LISTING-EXPIRED u105)
(define-constant ERR-LISTING-NOT-ACTIVE u106)
(define-constant ERR-INSUFFICIENT-FUNDS u107)
(define-constant ERR-TRANSFER-FAILED u108)
(define-constant ERR-ROYALTY-CALC-FAILED u109)
(define-constant ERR-INVALID-ROYALTY-RATE u110)
(define-constant ERR-INVALID-SELLER u111)
(define-constant ERR-INVALID-BUYER u112)
(define-constant ERR-LISTING-ALREADY-EXISTS u113)
(define-constant ERR-MAX-LISTINGS-EXCEEDED u114)
(define-constant ERR-INVALID-DURATION u115)
(define-constant ERR-INVALID-STATUS u116)
(define-constant ERR-UPDATE-NOT-ALLOWED u117)
(define-constant ERR-INVALID-UPDATE-PARAM u118)
(define-constant ERR-ROYALTY-TRANSFER-FAILED u119)
(define-constant ERR-SELLER-FEE-FAILED u120)

(define-data-var next-listing-id uint u1)
(define-data-var max-listings uint u5000)
(define-data-var platform-fee-rate uint u2)
(define-data-var platform-fee-receiver principal tx-sender)
(define-data-var authority-contract (optional principal) none)

(define-map listings
  uint
  {
    pass-id: uint,
    seller: principal,
    price: uint,
    royalty-rate: uint,
    royalty-receiver: principal,
    expiry-block: uint,
    status: bool,
    timestamp: uint
  }
)

(define-map listings-by-seller
  principal
  (list 100 uint)
)

(define-map listings-by-pass
  uint
  uint
)

(define-read-only (get-listing (id uint))
  (map-get? listings id)
)

(define-read-only (get-listings-by-seller (seller principal))
  (map-get? listings-by-seller seller)
)

(define-read-only (get-listing-by-pass (pass-id uint))
  (map-get? listings-by-pass pass-id)
)

(define-private (validate-price (price uint))
  (if (> price u0)
      (ok true)
      (err ERR-INVALID-PRICE))
)

(define-private (validate-duration (blocks uint))
  (if (and (> blocks u0) (<= blocks u10080))
      (ok true)
      (err ERR-INVALID-DURATION))
)

(define-private (validate-royalty-rate (rate uint))
  (if (<= rate u10)
      (ok true)
      (err ERR-INVALID-ROYALTY-RATE))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (asserts! (not (is-eq contract-principal 'SP000000000000000000002Q6VF78)) (err ERR-INVALID-SELLER))
    (asserts! (is-none (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-listings (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set max-listings new-max)
    (ok true)
  )
)

(define-public (set-platform-fee-rate (new-rate uint))
  (begin
    (asserts! (<= new-rate u5) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set platform-fee-rate new-rate)
    (ok true)
  )
)

(define-public (set-platform-fee-receiver (new-receiver principal))
  (begin
    (asserts! (not (is-eq new-receiver 'SP000000000000000000002Q6VF78)) (err ERR-INVALID-BUYER))
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set platform-fee-receiver new-receiver)
    (ok true)
  )
)

(define-public (list-pass
  (pass-id uint)
  (price uint)
  (duration-blocks uint)
  (royalty-rate uint)
  (royalty-receiver principal)
)
  (let (
        (listing-id (var-get next-listing-id))
        (current-max (var-get max-listings))
        (owner (unwrap! (contract-call? .pass-nft get-pass-owner pass-id) (err ERR-INVALID-PASS-ID)))
        (existing (map-get? listings-by-pass pass-id))
      )
    (asserts! (< listing-id current-max) (err ERR-MAX-LISTINGS-EXCEEDED))
    (asserts! (is-eq tx-sender owner) (err ERR-NOT-AUTHORIZED))
    (asserts! (is-none existing) (err ERR-LISTING-ALREADY-EXISTS))
    (try! (validate-price price))
    (try! (validate-duration duration-blocks))
    (try! (validate-royalty-rate royalty-rate))
    (asserts! (not (is-eq royalty-receiver 'SP000000000000000000002Q6VF78)) (err ERR-INVALID-BUYER))
    (map-set listings listing-id
      {
        pass-id: pass-id,
        seller: tx-sender,
        price: price,
        royalty-rate: royalty-rate,
        royalty-receiver: royalty-receiver,
        expiry-block: (+ block-height duration-blocks),
        status: true,
        timestamp: block-height
      }
    )
    (map-set listings-by-pass pass-id listing-id)
    (let ((seller-listings (default-to (list) (map-get? listings-by-seller tx-sender))))
      (map-set listings-by-seller tx-sender (append seller-listings listing-id))
    )
    (var-set next-listing-id (+ listing-id u1))
    (print { event: "pass-listed", id: listing-id, pass-id: pass-id })
    (ok listing-id)
  )
)

(define-public (buy-pass (listing-id uint))
  (let (
        (listing (unwrap! (map-get? listings listing-id) (err ERR-LISTING-NOT-FOUND)))
        (pass-id (get pass-id listing))
        (price (get price listing))
        (royalty-rate (get royalty-rate listing))
        (royalty-receiver (get royalty-receiver listing))
        (seller (get seller listing))
        (platform-fee (/ (* price (var-get platform-fee-rate)) u100))
        (royalty-amount (/ (* price royalty-rate) u100))
        (seller-amount (- (- price platform-fee) royalty-amount))
      )
    (asserts! (get status listing) (err ERR-LISTING-NOT-ACTIVE))
    (asserts! (< block-height (get expiry-block listing)) (err ERR-LISTING-EXPIRED))
    (asserts! (>= (stx-get-balance tx-sender) price) (err ERR-INSUFFICIENT-FUNDS))
    (try! (contract-call? .pass-nft transfer-pass pass-id tx-sender))
    (try! (stx-transfer? platform-fee tx-sender (var-get platform-fee-receiver)))
    (try! (stx-transfer? royalty-amount tx-sender royalty-receiver))
    (try! (stx-transfer? seller-amount tx-sender seller))
    (map-set listings listing-id
      (merge listing { status: false, timestamp: block-height })
    )
    (map-delete listings-by-pass pass-id)
    (print { event: "pass-sold", listing-id: listing-id, buyer: tx-sender })
    (ok true)
  )
)

(define-public (cancel-listing (listing-id uint))
  (let ((listing (unwrap! (map-get? listings listing-id) (err ERR-LISTING-NOT-FOUND)))
        (pass-id (get pass-id listing)))
    (asserts! (is-eq (get seller listing) tx-sender) (err ERR-NOT-AUTHORIZED))
    (asserts! (get status listing) (err ERR-LISTING-NOT-ACTIVE))
    (map-set listings listing-id
      (merge listing { status: false, timestamp: block-height })
    )
    (map-delete listings-by-pass pass-id)
    (print { event: "listing-canceled", id: listing-id })
    (ok true)
  )
)

(define-public (update-listing-price (listing-id uint) (new-price uint))
  (let ((listing (unwrap! (map-get? listings listing-id) (err ERR-LISTING-NOT-FOUND))))
    (asserts! (is-eq (get seller listing) tx-sender) (err ERR-NOT-AUTHORIZED))
    (asserts! (get status listing) (err ERR-LISTING-NOT-ACTIVE))
    (try! (validate-price new-price))
    (map-set listings listing-id
      (merge listing { price: new-price, timestamp: block-height })
    )
    (print { event: "listing-price-updated", id: listing-id, new-price: new-price })
    (ok true)
  )
)

(define-public (get-listing-count)
  (ok (var-get next-listing-id))
)