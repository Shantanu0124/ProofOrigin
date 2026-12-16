
import { useState } from 'react'
import { ethers } from 'ethers'
import './App.css'
import { getContract, getUserRole } from './utils/contract'

const CONTRACT_URL =
  'https://sepolia.etherscan.io/address/0xde2B25b949F265A20aE24D1d80D7dBf9223ee9A6'

const STATUS_NAMES = ['Registered', 'In Transit', 'Delivered', 'Recalled']

function App() {
  const [account, setAccount] = useState('')
  const [userRole, setUserRole] = useState('public')
  const [connecting, setConnecting] = useState(false)
  const [walletError, setWalletError] = useState('')
  const [notice, setNotice] = useState('')

  const [productId, setProductId] = useState('1')
  const [product, setProduct] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const [verifyError, setVerifyError] = useState('')

  const [name, setName] = useState('')
  const [brand, setBrand] = useState('')
  const [metadataHash, setMetadataHash] = useState('')
  const [location, setLocation] = useState('Pune, Maharashtra, India')
  const [notes, setNotes] = useState('')

  const [participant, setParticipant] = useState('')
  const [enabled, setEnabled] = useState(true)

  const [transferId, setTransferId] = useState('')
  const [newHolder, setNewHolder] = useState('')
  const [newStatus, setNewStatus] = useState('1')
  const [action, setAction] = useState('')
  const [transferLocation, setTransferLocation] = useState('')
  const [transferNotes, setTransferNotes] = useState('')

  const [recallId, setRecallId] = useState('')
  const [recallReason, setRecallReason] = useState('')

  async function getProvider() {
    if (!window.ethereum) {
      throw new Error('Please install MetaMask.')
    }

    const provider = new ethers.BrowserProvider(window.ethereum)
    const network = await provider.getNetwork()

    if (network.chainId !== 11155111n) {
      throw new Error('Please switch MetaMask to Sepolia Testnet.')
    }

    return provider
  }

  async function connectWallet() {
    setWalletError('')
    setNotice('')

    try {
      setConnecting(true)

      if (!window.ethereum) {
        throw new Error('MetaMask is not installed.')
      }

      await window.ethereum.request({ method: 'eth_requestAccounts' })

      const provider = await getProvider()
      const signer = await provider.getSigner()
      const address = await signer.getAddress()
      const role = await getUserRole(address)

      setAccount(address)
      setUserRole(role)
      setNotice(`Wallet connected successfully as ${role}.`)
    } catch (error) {
      console.error(error)
      setWalletError(error.reason || error.message || 'Wallet connection failed.')
    } finally {
      setConnecting(false)
    }
  }

  function disconnectWallet() {
    setAccount('')
    setUserRole('public')
    setProduct(null)
    setHistory([])
    setNotice('Wallet disconnected.')
    setWalletError('')
  }

  async function verifyProduct() {
    setLoading(true)
    setProduct(null)
    setHistory([])
    setVerifyError('')
    setNotice('')

    try {
      if (!/^[1-9]\d*$/.test(productId)) {
        throw new Error('Enter a valid positive Product ID.')
      }

      const provider = await getProvider()
      const contract = getContract(provider)
      const id = BigInt(productId)

      const registered = await contract.isProductRegistered(id)

      if (!registered) {
        throw new Error('This product is not registered on blockchain.')
      }

      const [p, h] = await Promise.all([
        contract.getProduct(id),
        contract.getHistory(id)
      ])

      setProduct({
        id: p.id.toString(),
        name: p.name,
        brand: p.brand,
        metadataHash: p.metadataHash,
        manufacturer: p.manufacturer,
        currentHolder: p.currentHolder,
        createdAt: new Date(Number(p.createdAt) * 1000).toLocaleString(),
        status: STATUS_NAMES[Number(p.status)],
        exists: p.exists
      })

      setHistory(h.map((entry, index) => ({
        id: index + 1,
        actor: entry.actor,
        action: entry.action,
        location: entry.location,
        timestamp: new Date(Number(entry.timestamp) * 1000).toLocaleString(),
        notes: entry.notes
      })))
    } catch (error) {
      console.error(error)
      setVerifyError(
        error.reason || error.shortMessage || error.message ||
        'Product verification failed.'
      )
    } finally {
      setLoading(false)
    }
  }

  async function registerProduct(e) {
    e.preventDefault()
    setNotice('')
    setWalletError('')

    try {
      if (!account || userRole !== 'manufacturer') {
        throw new Error('Only the manufacturer can register products.')
      }

      if (!ethers.isHexString(metadataHash, 32)) {
        throw new Error('Metadata Hash must be a valid 32-byte hex hash.')
      }

      const provider = await getProvider()
      const signer = await provider.getSigner()
      const contract = getContract(signer)

      const tx = await contract.registerProduct(
        name,
        brand,
        metadataHash,
        location,
        notes
      )

      setNotice('Registration transaction submitted. Waiting for confirmation...')
      const receipt = await tx.wait()

      let createdId = ''

      for (const log of receipt.logs) {
        try {
          const parsed = contract.interface.parseLog(log)
          if (parsed?.name === 'ProductRegistered') {
            createdId = parsed.args.productId.toString()
            break
          }
        } catch {
          // Ignore logs from other contracts.
        }
      }

      setNotice(
        createdId
          ? `Product registered successfully! Product ID: ${createdId}`
          : 'Product registration confirmed on blockchain.'
      )

      if (createdId) {
        setProductId(createdId)
        await verifyProductById(createdId)
      }

      setName('')
      setBrand('')
      setMetadataHash('')
      setNotes('')
    } catch (error) {
      console.error(error)
      setWalletError(error.reason || error.shortMessage || error.message)
    }
  }

  async function verifyProductById(id) {
    const provider = await getProvider()
    const contract = getContract(provider)

    const [registered, p, h] = await Promise.all([
      contract.isProductRegistered(id),
      contract.getProduct(id),
      contract.getHistory(id)
    ])

    if (!registered) return

    setProduct({
      id: p.id.toString(),
      name: p.name,
      brand: p.brand,
      metadataHash: p.metadataHash,
      manufacturer: p.manufacturer,
      currentHolder: p.currentHolder,
      createdAt: new Date(Number(p.createdAt) * 1000).toLocaleString(),
      status: STATUS_NAMES[Number(p.status)],
      exists: p.exists
    })

    setHistory(h.map((entry, index) => ({
      id: index + 1,
      actor: entry.actor,
      action: entry.action,
      location: entry.location,
      timestamp: new Date(Number(entry.timestamp) * 1000).toLocaleString(),
      notes: entry.notes
    })))
  }

  async function authorizeParticipant(e) {
    e.preventDefault()
    setNotice('')
    setWalletError('')

    try {
      if (userRole !== 'manufacturer') {
        throw new Error('Only the owner can authorize participants.')
      }

      if (!ethers.isAddress(participant)) {
        throw new Error('Enter a valid Ethereum wallet address.')
      }

      const provider = await getProvider()
      const signer = await provider.getSigner()
      const contract = getContract(signer)

      const tx = await contract.setAuthorized(participant, enabled)
      setNotice('Authorization transaction submitted. Waiting...')
      await tx.wait()

      setNotice(
        enabled
          ? 'Distributor authorized successfully!'
          : 'Distributor authorization removed successfully!'
      )
      setParticipant('')
    } catch (error) {
      console.error(error)
      setWalletError(error.reason || error.shortMessage || error.message)
    }
  }

  async function updateProduct(e) {
    e.preventDefault()
    setNotice('')
    setWalletError('')

    try {
      if (userRole !== 'distributor') {
        throw new Error('Only an authorized distributor can update products.')
      }

      if (!/^[1-9]\d*$/.test(transferId)) {
        throw new Error('Enter a valid Product ID.')
      }

      const provider = await getProvider()
      const signer = await provider.getSigner()
      const contract = getContract(signer)

      const holder = newHolder.trim()
        ? newHolder.trim()
        : ethers.ZeroAddress

      if (holder !== ethers.ZeroAddress && !ethers.isAddress(holder)) {
        throw new Error('Enter a valid new holder address.')
      }

      if (!action.trim()) {
        throw new Error('Please enter an action.')
      }

      const tx = await contract.updateProduct(
        transferId,
        holder,
        Number(newStatus),
        action,
        transferLocation,
        transferNotes
      )

      setNotice('Product update submitted. Waiting for confirmation...')
      await tx.wait()

      setNotice('Product updated successfully on blockchain!')
      setProductId(transferId)
      setTransferId('')
      setNewHolder('')
      setAction('')
      setTransferNotes('')
      await verifyProductById(transferId)
    } catch (error) {
      console.error(error)
      setWalletError(error.reason || error.shortMessage || error.message)
    }
  }

  async function recallProduct(e) {
    e.preventDefault()
    setNotice('')
    setWalletError('')

    try {
      if (userRole !== 'manufacturer') {
        throw new Error('Only the owner can recall a product.')
      }

      if (!/^[1-9]\d*$/.test(recallId)) {
        throw new Error('Enter a valid Product ID.')
      }

      const provider = await getProvider()
      const signer = await provider.getSigner()
      const contract = getContract(signer)

      const tx = await contract.recallProduct(
        recallId,
        recallReason,
        location
      )

      setNotice('Recall transaction submitted. Waiting...')
      await tx.wait()

      setNotice('Product successfully recalled.')
      setProductId(recallId)
      await verifyProductById(recallId)
      setRecallId('')
      setRecallReason('')
    } catch (error) {
      console.error(error)
      setWalletError(error.reason || error.shortMessage || error.message)
    }
  }

  return (
    <div className="app">
      <nav className="navbar">
        <h2>🛡️ ProofOrigin</h2>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#verify">Verify Product</a>
          {account && <a href="#dashboard">Dashboard</a>}
          <a href="#about">About</a>

          <button
            className="wallet-btn"
            onClick={account ? disconnectWallet : connectWallet}
            disabled={connecting}
          >
            {connecting
              ? 'Connecting...'
              : account
                ? `${account.slice(0, 6)}...${account.slice(-4)}`
                : 'Connect Wallet'}
          </button>
        </div>
      </nav>

      <main id="home">
        <section className="hero">
          <div className="hero-content">
            <span className="tag">BLOCKCHAIN POWERED AUTHENTICITY</span>
            <h1>
              Trust Every Product.<br />
              <span>Verify Its Origin.</span>
            </h1>
            <p>
              ProofOrigin uses blockchain technology to create
              transparent and tamper-resistant product histories.
            </p>
            <a className="primary-btn" href="#verify">
              Verify a Product →
            </a>
          </div>

          <div className="hero-card">
            <div className="shield">🛡️</div>
            <h3>Product Protected</h3>
            <p>Verified on Ethereum Blockchain</p>
            <div className="verified">✓ Blockchain Secured</div>
          </div>
        </section>

        {account && (
          <section className="verify-section" id="dashboard">
            <span className="tag">ROLE BASED ACCESS</span>

            <h2>
              {userRole === 'manufacturer'
                ? '🏭 Manufacturer Dashboard'
                : userRole === 'distributor'
                  ? '📦 Distributor Dashboard'
                  : '👤 Public User'}
            </h2>

            <p>Connected wallet: {account}</p>
            <p>
              Current role: <strong>{userRole.toUpperCase()}</strong>
            </p>

            {userRole === 'manufacturer' && (
              <div className="dashboard-panels">
                <div className="feature dashboard-card">
                  <h3>➕ Register New Product</h3>

                  <form className="dashboard-form" onSubmit={registerProduct}>
                    <input
                      required
                      placeholder="Product Name"
                      value={name}
                      onChange={e => setName(e.target.value)}
                    />

                    <input
                      required
                      placeholder="Brand"
                      value={brand}
                      onChange={e => setBrand(e.target.value)}
                    />

                    <input
                      required
                      placeholder="Metadata Hash (0x + 64 hex characters)"
                      value={metadataHash}
                      onChange={e => setMetadataHash(e.target.value)}
                    />

                    <input
                      required
                      placeholder="Manufacturing Location"
                      value={location}
                      onChange={e => setLocation(e.target.value)}
                    />

                    <textarea
                      placeholder="Registration Notes"
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                    />

                    <button type="submit">Register Product</button>
                  </form>
                </div>

                <div className="feature dashboard-card">
                  <h3>🔐 Manage Distributors</h3>

                  <form className="dashboard-form" onSubmit={authorizeParticipant}>
                    <input
                      required
                      placeholder="Distributor Wallet Address"
                      value={participant}
                      onChange={e => setParticipant(e.target.value)}
                    />

                    <select
                      value={enabled ? 'true' : 'false'}
                      onChange={e => setEnabled(e.target.value === 'true')}
                    >
                      <option value="true">Authorize</option>
                      <option value="false">Remove Authorization</option>
                    </select>

                    <button type="submit">Submit Authorization</button>
                  </form>
                </div>

                <div className="feature dashboard-card">
                  <h3>⚠️ Recall Product</h3>

                  <form className="dashboard-form" onSubmit={recallProduct}>
                    <input
                      required
                      type="number"
                      min="1"
                      placeholder="Product ID"
                      value={recallId}
                      onChange={e => setRecallId(e.target.value)}
                    />

                    <textarea
                      required
                      placeholder="Recall Reason"
                      value={recallReason}
                      onChange={e => setRecallReason(e.target.value)}
                    />

                    <button type="submit">Recall Product</button>
                  </form>
                </div>
              </div>
            )}

            {userRole === 'distributor' && (
              <div className="feature dashboard-card">
                <h3>🚚 Update Product / Delivery</h3>

                <form className="dashboard-form" onSubmit={updateProduct}>
                  <input
                    required
                    type="number"
                    min="1"
                    placeholder="Product ID"
                    value={transferId}
                    onChange={e => setTransferId(e.target.value)}
                  />

                  <input
                    placeholder="New Holder Address (leave blank to keep current holder)"
                    value={newHolder}
                    onChange={e => setNewHolder(e.target.value)}
                  />

                  <select
                    value={newStatus}
                    onChange={e => setNewStatus(e.target.value)}
                  >
                    <option value="1">In Transit</option>
                    <option value="2">Delivered</option>
                  </select>

                  <input
                    required
                    placeholder="Action (e.g. PRODUCT_DELIVERED)"
                    value={action}
                    onChange={e => setAction(e.target.value)}
                  />

                  <input
                    required
                    placeholder="Current Location"
                    value={transferLocation}
                    onChange={e => setTransferLocation(e.target.value)}
                  />

                  <textarea
                    placeholder="Update Notes"
                    value={transferNotes}
                    onChange={e => setTransferNotes(e.target.value)}
                  />

                  <button type="submit">Update Product</button>
                </form>
              </div>
            )}

            {userRole === 'public' && (
              <p>
                Your wallet does not have manufacturer or distributor
                permissions. You can still verify products below.
              </p>
            )}
          </section>
        )}

        <section className="features" id="about">
          <div className="feature">
            <h3>🔐 Secure Records</h3>
            <p>Product records stored on blockchain.</p>
          </div>

          <div className="feature">
            <h3>🔎 Easy Verification</h3>
            <p>Check product information using its ID.</p>
          </div>

          <div className="feature">
            <h3>📦 Supply Chain</h3>
            <p>Track product movement and ownership.</p>
          </div>
        </section>

        <section className="verify-section" id="verify">
          <span className="tag">PRODUCT AUTHENTICATION</span>
          <h2>Verify Your Product</h2>
          <p>Enter the product ID to check its blockchain record.</p>

          <div className="search-box">
            <input
              type="number"
              min="1"
              placeholder="Enter Product ID (e.g. 1)"
              value={productId}
              onChange={e => {
                setProductId(e.target.value)
                setProduct(null)
                setHistory([])
                setVerifyError('')
              }}
            />

            <button onClick={verifyProduct} disabled={!productId || loading}>
              {loading ? 'Checking...' : 'Verify'}
            </button>
          </div>

          {verifyError && <p className="notice">{verifyError}</p>}

          {product && (
            <div className="feature verification-card">
              <h2>✅ Product Verified on Blockchain</h2>

              <p><strong>Product ID:</strong> {product.id}</p>
              <p><strong>Product Name:</strong> {product.name}</p>
              <p><strong>Brand:</strong> {product.brand}</p>
              <p><strong>Status:</strong> {product.status}</p>
              <p><strong>Manufacturer:</strong> {product.manufacturer}</p>
              <p><strong>Current Holder:</strong> {product.currentHolder}</p>
              <p><strong>Registered On:</strong> {product.createdAt}</p>
              <p><strong>Metadata Hash:</strong></p>
              <p className="hash-value">{product.metadataHash}</p>

              <a href={CONTRACT_URL} target="_blank" rel="noreferrer">
                View Smart Contract on Etherscan ↗
              </a>

              <h3 className="history-heading">
                📦 Product History ({history.length} records)
              </h3>

              {history.map(entry => (
                <div key={entry.id} className="feature history-card">
                  <h3>{entry.id}. {entry.action}</h3>
                  <p><strong>Actor:</strong> {entry.actor}</p>
                  <p><strong>Location:</strong> {entry.location}</p>
                  <p><strong>Time:</strong> {entry.timestamp}</p>
                  <p><strong>Notes:</strong> {entry.notes}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer>
        <h3>🛡️ ProofOrigin</h3>
        <p>Building trust through blockchain technology.</p>
        <small>© 2026 ProofOrigin | Ethereum Sepolia Testnet Project</small>
      </footer>

      {(walletError || notice) && (
        <p className="notice status-message">
          {walletError || notice}
        </p>
      )}
    </div>
  )
}

export default App
