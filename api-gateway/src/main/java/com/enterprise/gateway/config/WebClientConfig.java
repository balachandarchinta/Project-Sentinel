package com.enterprise.gateway.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.reactive.ReactorClientHttpConnector;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.netty.http.client.HttpClient;
import reactor.netty.resources.ConnectionProvider;

import java.time.Duration;

@Configuration
public class WebClientConfig {

    @Value("${gateway.agent.secret:super-secret-agent-key}")
    private String agentSecret;

    @Bean
    public WebClient agentWebClient() {
        ConnectionProvider provider = ConnectionProvider.builder("agentConnectionProvider")
                .maxConnections(500) // Support concurrency to many agents
                .pendingAcquireTimeout(Duration.ofSeconds(5))
                .maxIdleTime(Duration.ofSeconds(20))
                .build();

        HttpClient httpClient = HttpClient.create(provider)
                .responseTimeout(Duration.ofSeconds(3)); // Circuit breaker limits timeout to 3s

        return WebClient.builder()
                .clientConnector(new ReactorClientHttpConnector(httpClient))
                .defaultHeader("X-Agent-Secret", agentSecret)
                .build();
    }
}
