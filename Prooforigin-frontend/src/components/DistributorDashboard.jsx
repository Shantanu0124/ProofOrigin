
import { useState } from "react";
import { ethers } from "ethers";
import { getContract } from "../utils/contract";

function DistributorDashboard({ account }) {
  const [productId, setProductId] = useState("");
  const [newHolder, setNewHolder] = useState("");
  const [status, setStatus] = useState("1");
  const [action, setAction] = useState("PRODUCT_STATUS_UPDATED");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function updateProduct(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    try {
      if (!window.ethereum) {
        throw new Error("Please install MetaMask.");
      }

      if (!/^[1-9]\d*$/.test(productId)) {
        throw new Error("Enter a valid Product ID.");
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

      let holder = ethers.ZeroAddress;

      if (newHolder.trim()) {
        if (!ethers.isAddress(newHolder.trim())) {
          throw new Error("Enter a valid new holder wallet address.");
        }

        holder = newHolder.trim();
      }

      if (!action.trim() || !location.trim()) {
        throw new Error("Action and location are required.");
      }

      const tx = await contract.updateProduct(
        productId,
        holder,
        Number(status),
        action.trim(),
        location.trim(),
        notes.trim()
      );

      setMessage("Transaction submitted. Waiting for confirmation...");

      await tx.wait();

      setMessage("Product successfully updated on blockchain!");

      setProductId("");
      setNewHolder("");
      setLocation("");
      setNotes("");
      setAction("PRODUCT_STATUS_UPDATED");

    } catch (err) {
      console.error(err);

      setError(
        err.reason ||
        err.shortMessage ||
        err.message ||
        "Product update failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="feature" style={{ margin: "25px 0", padding: "25px" }}>
      <h2>🚚 Distributor Dashboard</h2>

      <p>
        Update product movement, ownership and delivery status
        on the Sepolia blockchain.
      </p>

      <form onSubmit={updateProduct}>
        <input
          type="number"
          min="1"
          placeholder="Product ID"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          required
        />

        <input
          type="text"
          placeholder="New Holder Address (optional)"
          value={newHolder}
          onChange={(e) => setNewHolder(e.target.value)}
        />

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="1">In Transit</option>
          <option value="2">Delivered</option>
        </select>

        <input
          type="text"
          placeholder="Action (e.g. PRODUCT_DELIVERED)"
          value={action}
          onChange={(e) => setAction(e.target.value)}
          required
        />

        <input
          type="text"
          placeholder="Current Location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          required
        />

        <textarea
          placeholder="Update Notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows="4"
        />

        <button type="submit" disabled={loading}>
          {loading ? "Updating..." : "Update Product"}
        </button>
      </form>

      {message && <p className="notice">{message}</p>}

      {error && (
        <p className="notice" style={{ color: "#ff7777" }}>
          {error}
        </p>
      )}
    </section>
  );
}

export default DistributorDashboard;
