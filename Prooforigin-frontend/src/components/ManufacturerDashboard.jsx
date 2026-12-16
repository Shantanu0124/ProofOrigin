
import { useState } from "react";
import { ethers } from "ethers";
import { getContract } from "../utils/contract";

function ManufacturerDashboard({ account }) {
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [metadataHash, setMetadataHash] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function registerProduct(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    try {
      if (!window.ethereum) {
        throw new Error("Please install MetaMask.");
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const network = await provider.getNetwork();

      if (network.chainId !== 11155111n) {
        throw new Error("Switch MetaMask to Sepolia Testnet.");
      }

      const signer = await provider.getSigner();
      const signerAddress = await signer.getAddress();

      if (
        account &&
        signerAddress.toLowerCase() !== account.toLowerCase()
      ) {
        throw new Error("Connected wallet changed. Please reconnect.");
      }

      const contract = getContract(signer);

      const hash = metadataHash.trim();

      if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) {
        throw new Error(
          "Metadata Hash must be a valid 32-byte hex value (0x + 64 characters)."
        );
      }

      const tx = await contract.registerProduct(
        name.trim(),
        brand.trim(),
        hash,
        location.trim(),
        notes.trim()
      );

      setMessage("Transaction submitted. Waiting for confirmation...");

      const receipt = await tx.wait();

      let registeredId = "Check transaction on Etherscan";

      for (const log of receipt.logs) {
        try {
          const parsed = contract.interface.parseLog(log);

          if (parsed && parsed.name === "ProductRegistered") {
            registeredId = parsed.args.productId.toString();
            break;
          }
        } catch {
          // Ignore logs from other contracts.
        }
      }

      setMessage(
        `Product registered successfully! Product ID: ${registeredId}`
      );

      setName("");
      setBrand("");
      setMetadataHash("");
      setLocation("");
      setNotes("");
    } catch (err) {
      console.error(err);
      setError(
        err.reason ||
        err.shortMessage ||
        err.message ||
        "Product registration failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="feature" style={{ margin: "25px 0", padding: "25px" }}>
      <h2>🏭 Manufacturer Dashboard</h2>
      <p>Register a new product on the Sepolia blockchain.</p>

      <form onSubmit={registerProduct}>
        <input
          type="text"
          placeholder="Product Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <input
          type="text"
          placeholder="Brand"
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          required
        />

        <input
          type="text"
          placeholder="Metadata Hash (0x + 64 hex characters)"
          value={metadataHash}
          onChange={(e) => setMetadataHash(e.target.value)}
          required
        />

        <input
          type="text"
          placeholder="Location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          required
        />

        <textarea
          placeholder="Product notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows="4"
        />

        <button type="submit" disabled={loading}>
          {loading ? "Registering..." : "Register Product"}
        </button>
      </form>

      {message && <p className="notice">{message}</p>}
      {error && <p className="notice" style={{ color: "#ff7777" }}>{error}</p>}
    </section>
  );
}

export default ManufacturerDashboard;
