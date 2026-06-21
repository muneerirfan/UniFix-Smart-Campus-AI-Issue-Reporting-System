// UNIFIX - Chat.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { apiChatAsk, apiChatMenu } from '../api';

export default function Chat() {
	const [menuItems, setMenuItems] = useState([]);
	const [messages, setMessages] = useState([]);
	const [input, setInput] = useState('');
	const [loading, setLoading] = useState(false);
	const [menuLoading, setMenuLoading] = useState(true);
	const [isMobile, setIsMobile] = useState(false);
	const scrollerRef = useRef(null);

	const issueMenu = useMemo(() => menuItems.filter(m => m.category === 'issues'), [menuItems]);
	const faqMenu = useMemo(() => menuItems.filter(m => m.category === 'faq'), [menuItems]);
	const starterChips = useMemo(() => issueMenu.slice(0, 3), [issueMenu]);

	useEffect(() => {
		const apply = () => setIsMobile(window.innerWidth < 980);
		apply();
		window.addEventListener('resize', apply);
		return () => window.removeEventListener('resize', apply);
	}, []);

	useEffect(() => {
		let alive = true;
		(async () => {
			try {
				const { data } = await apiChatMenu();
				if (!alive) return;
				setMenuItems(Array.isArray(data?.menu) ? data.menu : []);
				const welcome = data?.welcome || 'Ask me anything about your issues and campus support FAQs.';
				setMessages([{ role: 'bot', text: welcome }]);
			} catch {
				if (!alive) return;
				setMessages([{ role: 'bot', text: 'Unable to load AI chat menu right now. Please retry in a moment.' }]);
			} finally {
				if (alive) setMenuLoading(false);
			}
		})();
		return () => { alive = false; };
	}, []);

	useEffect(() => {
		if (scrollerRef.current) {
			scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
		}
	}, [messages, loading]);

	async function ask(question, templateId = '') {
		const trimmed = (question || '').trim();
		if (!trimmed || loading) return;

		setMessages(prev => [...prev, { role: 'user', text: trimmed }]);
		setLoading(true);
		try {
			const { data } = await apiChatAsk({ question: trimmed, template_id: templateId });
			setMessages(prev => [...prev, { role: 'bot', text: data?.answer || 'No response available.' }]);
		} catch {
			setMessages(prev => [...prev, { role: 'bot', text: 'I could not process that request. Please try again.' }]);
		} finally {
			setLoading(false);
		}
	}

	function onSubmit(e) {
		e.preventDefault();
		const q = input;
		setInput('');
		ask(q);
	}

	return (
		<div style={{
			background:
				'radial-gradient(circle at 85% 12%, #e0efff 0%, rgba(224,239,255,0) 34%), radial-gradient(circle at 12% 90%, #d5f6ea 0%, rgba(213,246,234,0) 36%), var(--gray-50)',
			minHeight: 'calc(100vh - 56px)',
		}}>
			<div style={{ background: 'var(--white)', borderBottom: '2px solid var(--gray-200)', padding: '0 28px', height: 56, display: 'flex', alignItems: 'center' }}>
				<div>
					<div style={{ fontSize: 16, fontWeight: 700 }}>AI Chat</div>
					<div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Conversational assistant for issue tracking, counts, and FAQs</div>
				</div>
			</div>

			<div style={{
				padding: isMobile ? '14px' : '22px 28px',
				display: 'grid',
				gridTemplateColumns: isMobile ? '1fr' : '380px minmax(0, 1fr)',
				gap: 14,
				alignItems: 'start',
			}}>
				<aside style={{ background: 'var(--white)', border: '1px solid var(--border)', padding: 14, overflow: 'hidden', alignSelf: 'start' }}>
					<div style={{ fontWeight: 700, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10 }}>Quick Questions</div>

					{menuLoading ? (
						<div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Loading menu...</div>
					) : (
						<>
							<div style={{ fontSize: 11, color: 'var(--gray-500)', textTransform: 'uppercase', marginBottom: 8 }}>Issue Insights</div>
							<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
								{issueMenu.map(item => (
									<button
										key={item.id}
										className="btn btn-outline btn-sm"
										style={{ justifyContent: 'flex-start', textAlign: 'left', fontSize: 12, padding: '6px 8px', whiteSpace: 'normal', lineHeight: 1.3 }}
										onClick={() => ask(item.question, item.id)}
										disabled={loading}
									>
										{item.question}
									</button>
								))}
							</div>

							<div style={{ fontSize: 11, color: 'var(--gray-500)', textTransform: 'uppercase', marginBottom: 8 }}>FAQs</div>
							<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
								{faqMenu.map(item => (
									<button
										key={item.id}
										className="btn btn-outline btn-sm"
										style={{ justifyContent: 'flex-start', textAlign: 'left', fontSize: 12, padding: '6px 8px', whiteSpace: 'normal', lineHeight: 1.3 }}
										onClick={() => ask(item.question, item.id)}
										disabled={loading}
									>
										{item.question}
									</button>
								))}
							</div>
						</>
					)}
				</aside>

				<section style={{
					background: 'var(--white)',
					border: '1px solid var(--border)',
					height: isMobile ? 'calc(100vh - 240px)' : 'calc(100vh - 152px)',
					minHeight: isMobile ? 420 : 520,
					display: 'grid',
					gridTemplateRows: 'auto 1fr auto',
				}}>
					<div style={{ borderBottom: '1px solid var(--gray-200)', padding: '10px 12px', background: 'linear-gradient(90deg, #eef7ff 0%, #ecfdf5 100%)' }}>
						<div style={{ fontSize: 12, color: 'var(--gray-600)', marginBottom: 8 }}>Try asking in natural language:</div>
						<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
							{starterChips.map(chip => (
								<button
									key={chip.id}
									className="btn btn-outline btn-sm"
									style={{ padding: '5px 10px' }}
									onClick={() => ask(chip.question, chip.id)}
									disabled={loading}
								>
									{chip.question}
								</button>
							))}
						</div>
					</div>

					<div ref={scrollerRef} style={{ overflowY: 'auto', padding: 14, display: 'grid', gap: 12 }}>
						{messages.map((m, idx) => (
							<div
								key={idx}
								style={{
									justifySelf: m.role === 'user' ? 'end' : 'start',
									width: '100%',
									maxWidth: isMobile ? '95%' : '76%',
								}}
							>
								<div style={{
									fontSize: 11,
									textTransform: 'uppercase',
									letterSpacing: 0.5,
									color: m.role === 'user' ? 'var(--blue-dark)' : 'var(--gray-500)',
									marginBottom: 4,
									fontWeight: 700,
								}}>
									{m.role === 'user' ? 'You' : 'UNIFIX Assistant'}
								</div>
								<div style={{
									background: m.role === 'user' ? 'var(--blue-dark)' : 'var(--gray-100)',
									color: m.role === 'user' ? 'var(--white)' : 'var(--black)',
									border: m.role === 'user' ? '1px solid #0f2a4a' : '1px solid var(--border)',
									padding: '12px 14px',
									whiteSpace: 'pre-wrap',
									fontSize: 13,
									lineHeight: 1.52,
								}}>
									{m.text}
								</div>
							</div>
						))}

						{loading && (
							<div style={{ justifySelf: 'start', background: 'var(--gray-100)', border: '1px solid var(--border)', padding: '10px 12px', fontSize: 12, color: 'var(--gray-500)' }}>
								Thinking...
							</div>
						)}
					</div>

					<form onSubmit={onSubmit} style={{ borderTop: '1px solid var(--border)', padding: 10, display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, background: 'var(--white)' }}>
						<input
							value={input}
							onChange={(e) => setInput(e.target.value)}
							placeholder="Message UNIFIX Assistant..."
							className="form-control"
							disabled={loading}
						/>
						<button type="submit" className="btn btn-secondary" disabled={loading || !input.trim()}>
							Send
						</button>
					</form>
				</section>
			</div>
		</div>
	);
}
