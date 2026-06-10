package com.enterprise.gateway.service;

import com.enterprise.gateway.model.LogRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.time.Duration;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class LogSearchCoordinator {
    private static final Logger logger = LoggerFactory.getLogger(LogSearchCoordinator.class);

    private final WebClient webClient;
    private final List<String> agentUrls;

    @Autowired
    public LogSearchCoordinator(WebClient webClient,
                                @Value("${gateway.agents:http://localhost:8081}") String agentsConfig) {
        this.webClient = webClient;
        this.agentUrls = Arrays.stream(agentsConfig.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toList());
    }

    public List<String> getAgentUrls() {
        return agentUrls;
    }

    public Mono<Map<String, Object>> checkAgentHealth(String url) {
        return webClient.get()
                .uri(url + "/health")
                .retrieve()
                .bodyToMono(new ParameterizedTypeReference<Map<String, Object>>() {})
                .timeout(Duration.ofSeconds(2))
                .onErrorResume(e -> {
                    Map<String, Object> error = new HashMap<>();
                    error.put("status", "DOWN");
                    error.put("serverName", url);
                    error.put("error", e.getMessage());
                    return Mono.just(error);
                });
    }

    public Mono<List<LogRecord>> coordinateSearch(Map<String, Object> searchParams) {
        if (agentUrls.isEmpty()) {
            return Mono.just(Collections.emptyList());
        }

        // Fan out parallel REST calls to all agents
        return Flux.fromIterable(agentUrls)
                .flatMap(url -> callAgentSearch(url, searchParams)
                        .onErrorResume(e -> {
                            logger.error("Failed to query log agent at {}: {}", url, e.getMessage());
                            return Mono.just(Collections.emptyList());
                        })
                )
                .collectList()
                .map(lists -> {
                    List<LogRecord> aggregated = new ArrayList<>();
                    for (List<LogRecord> list : lists) {
                        aggregated.addAll(list);
                    }
                    
                    // Chronological sort
                    aggregated.sort((a, b) -> {
                        String tsA = a.getTimestamp();
                        String tsB = b.getTimestamp();
                        if (tsA == null || tsB == null) return 0;
                        return tsA.compareTo(tsB);
                    });
                    
                    return aggregated;
                });
    }

    private Mono<List<LogRecord>> callAgentSearch(String url, Map<String, Object> body) {
        return webClient.post()
                .uri(url + "/api/v1/agent/search")
                .bodyValue(body)
                .retrieve()
                .bodyToFlux(LogRecord.class)
                .collectList()
                .timeout(Duration.ofSeconds(3)); // Hard timeout cap
    }
}
